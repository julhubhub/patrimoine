import { describe, expect, it } from 'vitest';
import { toArtifactPage } from './artifact-page';

// Copie réduite de ce que Vite produit dans dist/index.html.
const BUILT_PAGE = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Notre patrimoine</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap"
      rel="stylesheet"
    />
    <script type="module" crossorigin src="./assets/index-abc.js"></script>
    <link rel="stylesheet" crossorigin href="./assets/index-def.css">
  </head>
  <body>
    <div id="root" lang="fr"><p class="boot">Chargement…</p></div>
  </body>
</html>
`;

function readText(path: string): string {
  if (path === 'assets/index-def.css') {
    return 'body{margin:0}\n';
  }
  throw new Error(`Fichier absent : ${path}`);
}

describe('toArtifactPage', () => {
  it('retire le squelette du document et garde le contenu', () => {
    const { html } = toArtifactPage(BUILT_PAGE, { readText });
    expect(html).not.toMatch(/<!doctype|<html|<head|<body|charset|name="viewport"/i);
    expect(html).toContain('<title>Notre patrimoine</title>');
    expect(html).toContain('<meta name="claude:viewport-fit-sides" content="cover">');
    expect(html).toContain('<div id="root" lang="fr"><p class="boot">Chargement…</p></div>');
  });

  it('intègre la feuille de style et garde le script comme fichier voisin', () => {
    const page = toArtifactPage(BUILT_PAGE, { readText });
    expect(page.html).toContain('<style>\nbody{margin:0}\n</style>');
    expect(page.html).not.toContain('index-def.css');
    expect(page.html).toContain('<script type="module" src="assets/index-abc.js"></script>');
    expect(page.files).toEqual(['assets/index-abc.js']);
  });

  it('garde les polices Google et leurs préconnexions', () => {
    const { html } = toArtifactPage(BUILT_PAGE, { readText });
    expect(html).toContain('<link rel="preconnect" href="https://fonts.googleapis.com">');
    expect(html).toContain('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>');
    expect(html).toContain(
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap">',
    );
  });

  it('remplace le titre et refuse un titre hors format', () => {
    const page = toArtifactPage(BUILT_PAGE, { readText, title: 'Notre patrimoine démo' });
    expect(page.html).toContain('<title>Notre patrimoine démo</title>');
    expect(() => toArtifactPage(BUILT_PAGE, { readText, title: 'Démo' })).toThrow(/2 à 4 mots/);
  });

  it('refuse un titre abîmé par cmd.exe', () => {
    expect(() => toArtifactPage(BUILT_PAGE, { readText, title: '^Notre^ patrimoine^ démo^' })).toThrow(/suspect/);
  });

  it('refuse un script externe ou un chemin absolu', () => {
    const external = BUILT_PAGE.replace('./assets/index-abc.js', 'https://exemple.test/app.js');
    expect(() => toArtifactPage(external, { readText })).toThrow(/externe/);
    const absolute = BUILT_PAGE.replace('./assets/index-abc.js', '/assets/index-abc.js');
    expect(() => toArtifactPage(absolute, { readText })).toThrow(/non relatif/);
  });

  it('refuse une balise inattendue plutôt que de la perdre', () => {
    const withIcon = BUILT_PAGE.replace('</head>', '<link rel="icon" href="./favicon.svg" />\n</head>');
    expect(() => toArtifactPage(withIcon, { readText })).toThrow(/inattendue/);
  });

  it('refuse une feuille de style qui cite un fichier', () => {
    const withImage = (path: string) => (path === 'assets/index-def.css' ? 'body{background:url(./fond.png)}' : '');
    expect(() => toArtifactPage(BUILT_PAGE, { readText: withImage })).toThrow(/url/);
  });
});
