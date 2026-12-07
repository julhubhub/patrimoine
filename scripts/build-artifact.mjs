// Prépare la publication comme page Claude : lit un build de Vite et écrit la page au format Claude.
// Usage :
//   npm run build:artifact        → dist/ (vraie application, base de la page) vers dist-artifact/
//   npm run build:artifact:demo   → dist-demo/ (données fictives) vers dist-artifact-demo/
// Option : --title "Titre de 2 à 4 mots" (appeler node directement : cmd.exe abîme le texte passé par npm sous Windows).
// Le dossier de sortie est recréé à chaque lancement : ne rien y ranger à la main.
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { toArtifactPage } from './artifact-page.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
// Limite d'une page Claude et de chacun de ses fichiers texte.
const MAX_BYTES = 16 * 1024 * 1024;

const { values } = parseArgs({ options: { title: { type: 'string' }, demo: { type: 'boolean', default: false } } });
const distDir = join(root, values.demo ? 'dist-demo' : 'dist');
const outDir = join(root, values.demo ? 'dist-artifact-demo' : 'dist-artifact');
// La démo garde un titre à part, pour ne pas la confondre avec la vraie page dans la galerie.
const title = values.title ?? (values.demo ? 'Patrimoine, démo' : undefined);

const page = toArtifactPage(readFileSync(join(distDir, 'index.html'), 'utf8'), {
  title,
  readText: (path) => readFileSync(join(distDir, path), 'utf8'),
});

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'index.html'), page.html);
for (const file of page.files) {
  mkdirSync(dirname(join(outDir, file)), { recursive: true });
  copyFileSync(join(distDir, file), join(outDir, file));
}
// Contrôle local uniquement, jamais publié : la page dans un squelette proche de celui de l'hébergeur.
writeFileSync(join(outDir, 'local-check.html'), wrapLikeHost(page.html));
// Vraie version seulement : la même page avec une fausse base Claude (scripts/fake-claude-runtime.js).
if (!values.demo) {
  copyFileSync(join(root, 'scripts', 'fake-claude-runtime.js'), join(outDir, 'fake-claude-runtime.js'));
  writeFileSync(join(outDir, 'fake-claude.html'), wrapLikeHost(page.html, '<script src="fake-claude-runtime.js"></script>'));
}

console.log(`Page Claude prête dans ${values.demo ? 'dist-artifact-demo' : 'dist-artifact'}/ :`);
for (const file of ['index.html', ...page.files]) {
  const bytes = statSync(join(outDir, file)).size;
  console.log(`  ${file}  ${(bytes / 1024).toFixed(1)} kB`);
  if (bytes > MAX_BYTES) {
    throw new Error(`${file} dépasse la limite de 16 Mo d'une page Claude.`);
  }
}
console.log(
  `Contrôle local : npx vite preview --outDir ${values.demo ? 'dist-artifact-demo' : 'dist-artifact'}, puis ouvrir /local-check.html` +
    (values.demo ? '' : ' (ou /fake-claude.html, avec une fausse base)'),
);

// Squelette ajouté par Claude autour de la page, relevé sur une page publiée le 2026-12-06.
// `headExtra` : balises ajoutées en fin de <head> (la fausse base doit exister avant le script de l'application).
function wrapLikeHost(content, headExtra = '') {
  return [
    '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">',
    `<style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style>${headExtra}</head><body>`,
    content,
    '</body></html>',
    '',
  ].join('\n');
}
