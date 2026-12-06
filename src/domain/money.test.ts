import { describe, expect, it } from 'vitest';
import { formatEuro } from './money';

// Intl.NumberFormat en français utilise des espaces insécables (U+202F, U+00A0)
// et parfois le vrai signe moins (U+2212) : on les normalise pour des attentes lisibles.
const normalize = (text: string) => text.replace(/[  ]/g, ' ').replace(/−/g, '-');

describe('formatEuro', () => {
  it('formate un montant à la française, arrondi à l’euro', () => {
    expect(normalize(formatEuro(1234.4))).toBe('1 234 €');
  });

  it('affiche les montants négatifs avec un signe moins', () => {
    expect(normalize(formatEuro(-850))).toBe('-850 €');
  });

  it('n’affiche pas « -0 € » pour un petit montant négatif arrondi à zéro', () => {
    expect(normalize(formatEuro(-0.4))).toBe('0 €');
  });

  it('refuse une valeur qui n’est pas un nombre fini', () => {
    expect(() => formatEuro(Number.NaN)).toThrow(RangeError);
    expect(() => formatEuro(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
