import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatCompactEuro,
  formatEuro,
  formatEuroCents,
  formatShare,
  formatSignedEuro,
  HIDDEN_AMOUNT,
  maskAmountsInText,
  setAmountsHidden,
} from '../domain/money';
import { loadAmountsHidden, saveAmountsHidden, type PrivacyStore } from './privacy';

function memoryStore(): PrivacyStore & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  };
}

describe('montants masqués', () => {
  afterEach(() => setAmountsHidden(false));

  it('remplace chaque montant par « ••• € », sans toucher aux pourcentages', () => {
    setAmountsHidden(true);
    expect(formatEuro(1234)).toBe(HIDDEN_AMOUNT);
    expect(formatEuroCents(9.99)).toBe(HIDDEN_AMOUNT);
    expect(formatSignedEuro(-850)).toBe(HIDDEN_AMOUNT);
    expect(formatCompactEuro(48250)).toBe(HIDDEN_AMOUNT);
    expect(formatShare(0.374).replace(/\s/g, ' ')).toBe('37 %');
  });

  it('réaffiche les montants une fois le masque retiré', () => {
    setAmountsHidden(true);
    setAmountsHidden(false);
    expect(formatEuro(1234).replace(/\s/g, ' ')).toBe('1 234 €');
  });

  it('masque les montants écrits dans un texte libre, et seulement quand c’est demandé', () => {
    const text = 'Gardez 12 000 € de côté (soit 6 mois), versez 250 euros par mois et visez 1,2 M€ ; PEA à 37 %.';
    expect(maskAmountsInText(text)).toBe(text);
    setAmountsHidden(true);
    expect(maskAmountsInText(text)).toBe(
      'Gardez ••• € de côté (soit 6 mois), versez ••• € par mois et visez ••• € ; PEA à 37 %.',
    );
    expect(maskAmountsInText('Montant : -1 234,56 €.')).toBe('Montant : ••• €.');
  });

  it('refuse toujours un montant invalide, même masqué', () => {
    setAmountsHidden(true);
    expect(() => formatEuro(Number.NaN)).toThrow(RangeError);
  });
});

describe('choix retenu sur l’appareil', () => {
  it('relit le choix enregistré', () => {
    const store = memoryStore();
    expect(loadAmountsHidden(() => store)).toBe(false);
    expect(saveAmountsHidden(true, () => store)).toBe(true);
    expect(loadAmountsHidden(() => store)).toBe(true);
    saveAmountsHidden(false, () => store);
    expect(loadAmountsHidden(() => store)).toBe(false);
  });

  it('affiche les montants si le navigateur refuse le stockage', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken = () => {
      throw new Error('stockage bloqué');
    };
    expect(loadAmountsHidden(broken)).toBe(false);
    expect(saveAmountsHidden(true, broken)).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
