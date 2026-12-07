import { describe, expect, it } from 'vitest';
import css from './themes.css?raw';
import { PALETTES } from './appearance';

// Vérifie que chaque thème du menu « Apparence » existe dans themes.css et reste lisible,
// en clair comme en sombre. Seuils WCAG : 4,5 pour le texte, 3 pour les repères graphiques.

// Variables que chaque palette doit définir, ni plus ni moins.
const PALETTE_TOKENS = [
  'accent',
  'axis',
  'bg',
  'ink',
  'line',
  'muted',
  'on-accent',
  'surface',
  'surface-2',
];

// [couleur, fond, contraste minimal]
const PAIRS: readonly [string, string, number][] = [
  // Texte
  ['ink', 'bg', 4.5],
  ['ink', 'surface', 4.5],
  ['ink', 'surface-2', 4.5],
  ['muted', 'bg', 4.5],
  ['muted', 'surface', 4.5],
  ['muted', 'surface-2', 4.5],
  ['on-accent', 'accent', 4.5],
  ['good', 'surface', 4.5],
  ['good', 'good-bg', 4.5],
  ['bad', 'surface', 4.5],
  ['bad', 'bad-bg', 4.5],
  // Repères graphiques : pastille choisie, anneau de focus, courbe et barres.
  // (--liquidity-available, la part la plus claire, est toujours accompagnée de son montant écrit.)
  ['accent', 'surface', 3],
  ['focus', 'bg', 3],
  ['focus', 'surface', 3],
  ['chart-main', 'surface', 3],
  ['liquidity-mobilizable', 'surface', 3],
  ['liquidity-locked', 'surface', 3],
];

const MODES = ['clair', 'sombre'] as const;

type Tokens = Map<string, readonly [light: string, dark: string]>;

function readTokens(block: string): Tokens {
  const tokens: Tokens = new Map();
  for (const match of block.matchAll(/--([a-z0-9-]+):\s*light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)/gi)) {
    const [, name = '', light = '', dark = ''] = match;
    tokens.set(name, [light, dark]);
  }
  return tokens;
}

function paletteBlock(id: string): string | undefined {
  return new RegExp(`\\[data-palette='${id}'\\][^{]*\\{([^}]*)\\}`).exec(css)?.[1];
}

// Luminance relative et contraste, selon la définition WCAG 2.
function luminance(hex: string): number {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

const shared = readTokens(/^:root \{([^}]*)\}/m.exec(css)?.[1] ?? '');

describe('themes.css', () => {
  it('calcule les contrastes comme la WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    // Gris de référence : juste sous le seuil du texte.
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it('lit bien le fichier (couleurs communes trouvées)', () => {
    expect(shared.has('focus')).toBe(true);
    expect(shared.has('chart-main')).toBe(true);
  });

  for (const palette of PALETTES) {
    describe(`thème ${palette.label}`, () => {
      const block = paletteBlock(palette.id);

      it('définit toutes les variables de palette', () => {
        expect(block, `bloc [data-palette='${palette.id}'] absent de themes.css`).toBeDefined();
        expect([...readTokens(block ?? '').keys()].sort()).toEqual(PALETTE_TOKENS);
      });

      it('garde des contrastes suffisants en clair et en sombre', () => {
        const tokens: Tokens = new Map([...shared, ...readTokens(block ?? '')]);
        const failures: string[] = [];
        for (const [foreground, background, minimum] of PAIRS) {
          MODES.forEach((mode, index) => {
            const color = tokens.get(foreground)?.[index];
            const behind = tokens.get(background)?.[index];
            if (color === undefined || behind === undefined) {
              failures.push(`${mode} : --${foreground} ou --${background} manquant`);
              return;
            }
            const ratio = contrast(color, behind);
            if (ratio < minimum) {
              failures.push(`${mode} : --${foreground} sur --${background} = ${ratio.toFixed(2)} (minimum ${minimum})`);
            }
          });
        }
        expect(failures).toEqual([]);
      });
    });
  }
});
