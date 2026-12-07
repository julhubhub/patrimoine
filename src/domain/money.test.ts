import { describe, expect, it } from 'vitest';
import {
  formatAmountInput,
  formatCompactEuro,
  formatEuro,
  formatEuroCents,
  formatRate,
  formatShare,
  formatSignedEuro,
  formatSignedPercent,
  parseAmountInput,
} from './money';

// Intl.NumberFormat en français utilise des espaces insécables (U+202F, U+00A0)
// et parfois le vrai signe moins (U+2212) : on les normalise pour des attentes lisibles.
const normalize = (text: string) => text.replace(/[  ]/g, ' ').replace(/−/g, '-');

describe('formatEuroCents', () => {
  it('affiche les centimes seulement quand le montant n’est pas rond', () => {
    expect(normalize(formatEuroCents(9.99))).toBe('9,99 €');
    expect(normalize(formatEuroCents(42.5))).toBe('42,50 €');
    expect(normalize(formatEuroCents(1250))).toBe('1 250 €');
  });

  it('arrondit au centime et garde le signe moins', () => {
    expect(normalize(formatEuroCents(1002.6000000000001))).toBe('1 002,60 €');
    expect(normalize(formatEuroCents(-120.5))).toBe('-120,50 €');
    expect(normalize(formatEuroCents(-0.001))).toBe('0 €');
  });

  it('refuse une valeur qui n’est pas un nombre fini', () => {
    expect(() => formatEuroCents(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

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

describe('formatSignedEuro', () => {
  it('affiche le signe d’une variation, sauf pour zéro', () => {
    expect(normalize(formatSignedEuro(1234.4))).toBe('+1 234 €');
    expect(normalize(formatSignedEuro(-850))).toBe('-850 €');
    expect(normalize(formatSignedEuro(-0.4))).toBe('0 €');
    expect(normalize(formatSignedEuro(0))).toBe('0 €');
  });
});

describe('formatSignedPercent', () => {
  it('affiche une variation en pourcentage, avec une décimale au plus', () => {
    expect(normalize(formatSignedPercent(0.0213))).toBe('+2,1 %');
    expect(normalize(formatSignedPercent(-0.375))).toBe('-37,5 %');
    expect(normalize(formatSignedPercent(0.00001))).toBe('0 %');
  });
});

describe('formatShare', () => {
  it('affiche une part arrondie à l’unité', () => {
    expect(normalize(formatShare(0.374))).toBe('37 %');
  });
});

describe('formatCompactEuro', () => {
  it('raccourcit les grands montants pour les axes', () => {
    expect(normalize(formatCompactEuro(850))).toBe('850 €');
    expect(normalize(formatCompactEuro(1500))).toBe('1,5 k €');
    expect(normalize(formatCompactEuro(48250))).toBe('48 k €');
  });
});

describe('valeurs invalides', () => {
  it('sont refusées par tous les formats', () => {
    expect(() => formatSignedEuro(Number.NaN)).toThrow(RangeError);
    expect(() => formatSignedPercent(Number.NaN)).toThrow(RangeError);
    expect(() => formatShare(Number.NaN)).toThrow(RangeError);
    expect(() => formatCompactEuro(Number.NaN)).toThrow(RangeError);
  });
});

describe('parseAmountInput', () => {
  it('lit les montants saisis à la française ou à l’anglaise', () => {
    expect(parseAmountInput('1 234,56')).toBe(1234.56);
    expect(parseAmountInput('1234.5')).toBe(1234.5);
    expect(parseAmountInput(' 1 234 € ')).toBe(1234);
    expect(parseAmountInput('-50')).toBe(-50);
    expect(parseAmountInput('0')).toBe(0);
  });

  it('refuse ce qui n’est pas un montant', () => {
    expect(parseAmountInput('')).toBeNull();
    expect(parseAmountInput('douze')).toBeNull();
    expect(parseAmountInput('1,2,3')).toBeNull();
    expect(parseAmountInput('12,345')).toBeNull();
  });
});

describe('formatAmountInput', () => {
  it('prépare un montant pour un champ de saisie, que parseAmountInput relit', () => {
    expect(formatAmountInput(1234.5)).toBe('1234,5');
    expect(formatAmountInput(-80)).toBe('-80');
    expect(parseAmountInput(formatAmountInput(9876.54))).toBe(9876.54);
  });
});

describe('espaces des montants et des pourcentages', () => {
  const nbsp = String.fromCharCode(0xa0);
  const narrow = String.fromCharCode(0x202f);

  it('sépare les milliers par la même espace insécable, dès 4 chiffres', () => {
    expect(formatEuro(1234)).toBe(`1${nbsp}234${nbsp}€`);
    expect(formatEuro(12345)).toBe(`12${nbsp}345${nbsp}€`);
  });

  it('n’emploie jamais l’espace fine, quelle que soit la mise en forme', () => {
    const texts = [
      formatEuro(1550),
      formatEuroCents(1234.5),
      formatSignedEuro(4321),
      formatSignedPercent(0.111),
      formatShare(0.37),
      formatCompactEuro(48250),
      formatRate(0.015),
    ];
    for (const text of texts) {
      expect(text).not.toContain(narrow);
    }
    expect(formatShare(0.37)).toBe(`37${nbsp}%`);
    expect(formatRate(0.015)).toBe(`1,5${nbsp}%`);
  });
});
