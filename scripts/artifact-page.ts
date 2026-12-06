/**
 * Transforme la page produite par Vite (dist/index.html) en page « contenu seul »,
 * le format des pages Claude : l'hébergeur ajoute lui-même doctype, html, head et body.
 * - la feuille de style de l'application est intégrée dans une balise <style> ;
 * - le script de l'application reste un fichier publié à côté de la page ;
 * - seules les polices Google peuvent venir d'un autre site.
 * Toute balise inattendue arrête la transformation, pour ne rien perdre en silence.
 * Fonction pure : la lecture des fichiers est fournie par l'appelant, ce qui permet de la tester.
 */

export interface ArtifactPageOptions {
  /** Lit un fichier texte du build à partir de son chemin relatif (ex. « assets/index.css »). */
  readText: (path: string) => string;
  /** Titre de la page publiée, de 2 à 4 mots ; par défaut, celui de index.html. */
  title?: string;
}

export interface ArtifactPage {
  /** Contenu de la page à publier. */
  html: string;
  /** Fichiers à publier à côté de la page : chemins relatifs, sans « / » au début. */
  files: string[];
}

const FONT_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

export function toArtifactPage(source: string, options: ArtifactPageOptions): ArtifactPage {
  let head = between(source, /<head(\s[^>]*)?>/i, /<\/head>/i, 'head');
  let body = between(source, /<body(\s[^>]*)?>/i, /<\/body>/i, 'body');

  const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(head);
  if (titleMatch === null) {
    throw new Error('Balise <title> introuvable dans la page du build.');
  }
  head = head.replace(titleMatch[0], '');
  const title = options.title === undefined ? checkTitle(titleMatch[1] ?? '') : escapeText(checkTitle(options.title));

  const scripts: string[] = [];
  const takeScripts = (markup: string) =>
    markup.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (tag, attributeSource: string, content: string) => {
      const attributes = parseAttributes(attributeSource);
      const src = attributes.get('src');
      if (src === undefined || content.trim() !== '' || attributes.get('type') !== 'module') {
        throw unexpected(tag);
      }
      scripts.push(toLocalPath(src));
      return '';
    });
  head = takeScripts(head);
  body = takeScripts(body);

  const fontLinks: string[] = [];
  const styles: string[] = [];
  const preloads: string[] = [];
  const rest = head.replace(/<(meta|link)\b([^>]*?)\/?>/gi, (tag, name: string, attributeSource: string) => {
    const attributes = parseAttributes(attributeSource);
    if (name.toLowerCase() === 'meta') {
      // Le jeu de caractères et la mise à l'échelle sur mobile sont fournis par l'hébergeur.
      if (attributes.has('charset') || attributes.get('name') === 'viewport') {
        return '';
      }
      throw unexpected(tag);
    }
    const rel = attributes.get('rel');
    const href = attributes.get('href') ?? '';
    if (rel === 'preconnect' && FONT_ORIGINS.includes(href)) {
      fontLinks.push(`<link rel="preconnect" href="${href}"${attributes.has('crossorigin') ? ' crossorigin' : ''}>`);
    } else if (rel === 'stylesheet' && href.startsWith(`${FONT_ORIGINS[0]}/`)) {
      fontLinks.push(`<link rel="stylesheet" href="${href}">`);
    } else if (rel === 'stylesheet') {
      styles.push(inlineCss(options.readText(toLocalPath(href)), href));
    } else if (rel === 'modulepreload') {
      preloads.push(toLocalPath(href));
    } else {
      throw unexpected(tag);
    }
    return '';
  });
  if (rest.trim() !== '') {
    throw unexpected(rest.trim());
  }

  const parts = [
    `<title>${title}</title>`,
    // Promesse faite à l'hébergeur : la page gère elle-même les marges des bords d'écran (env(safe-area-inset-*)).
    '<meta name="claude:viewport-fit-sides" content="cover">',
    ...fontLinks,
    ...styles,
    body.trim(),
    ...preloads.map((path) => `<link rel="modulepreload" href="${path}">`),
    ...scripts.map((path) => `<script type="module" src="${path}"></script>`),
  ];
  return { html: `${parts.join('\n')}\n`, files: [...new Set([...scripts, ...preloads])] };
}

function between(source: string, open: RegExp, close: RegExp, name: string): string {
  const start = open.exec(source);
  const end = close.exec(source);
  if (start === null || end === null || end.index < start.index) {
    throw new Error(`Balise <${name}> introuvable dans la page du build.`);
  }
  return source.slice(start.index + start[0].length, end.index);
}

function parseAttributes(source: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const match of source.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    const name = match[1];
    if (name !== undefined) {
      attributes.set(name.toLowerCase(), match[2] ?? match[3] ?? match[4] ?? '');
    }
  }
  return attributes;
}

function toLocalPath(url: string): string {
  if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(url)) {
    throw new Error(`Fichier externe non autorisé dans une page Claude : ${url}`);
  }
  if (url.startsWith('/')) {
    throw new Error(`Chemin non relatif : ${url} (vérifier « base: './' » dans vite.config.ts)`);
  }
  const path = url.replace(/^(\.\/)+/, '');
  if (path === '' || path.split('/').includes('..')) {
    throw new Error(`Chemin inattendu : ${url}`);
  }
  return path;
}

function inlineCss(css: string, href: string): string {
  if (/<\/style/i.test(css)) {
    throw new Error(`La feuille de style ${href} contient « </style> » : impossible de l'intégrer.`);
  }
  // Une fois intégrée, un fichier cité par url(…) ne serait plus trouvé au même endroit.
  if (/url\(\s*['"]?(?!data:)/i.test(css)) {
    throw new Error(`La feuille de style ${href} cite un fichier avec url(…) : à traiter avant de l'intégrer.`);
  }
  return `<style>\n${css.trim()}\n</style>`;
}

function checkTitle(title: string): string {
  const trimmed = title.trim();
  // Sous Windows, « npm run … -- --title » passe par cmd.exe, qui glisse des « ^ » dans le texte.
  if (/[\^"]/.test(trimmed)) {
    throw new Error(`Titre suspect : « ${trimmed} ». Lancer plutôt : node scripts/build-artifact.mjs --title "…"`);
  }
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  if (words < 2 || words > 4) {
    throw new Error(`Le titre d'une page Claude doit compter de 2 à 4 mots : « ${trimmed} »`);
  }
  return trimmed;
}

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function unexpected(markup: string): Error {
  return new Error(`Balise inattendue dans la page du build : ${markup.replace(/\s+/g, ' ')}`);
}
