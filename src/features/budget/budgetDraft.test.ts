import { describe, expect, it } from 'vitest';
import { SHARED, type BudgetLine } from '../../domain/types';
import { draftFromLine, lineFromDraft, parseSharePercent, splitRuleName, type BudgetDraft } from './budgetDraft';

const courses: BudgetLine = {
  id: 'courses',
  kind: 'expense',
  label: 'Courses',
  amount: 450.5,
  owner: SHARED,
  split: 'custom',
  firstShare: 0.6,
};

function draft(fields: Partial<BudgetDraft>): BudgetDraft {
  return { ...draftFromLine(null, { kind: 'expense', owner: SHARED }), label: 'Énergie', amount: '85', ...fields };
}

describe('splitRuleName', () => {
  it('dit « moitié-moitié » à deux, « à parts égales » sinon', () => {
    expect(splitRuleName('equal', 2)).toBe('Moitié-moitié');
    expect(splitRuleName('equal', 3)).toBe('À parts égales');
    expect(splitRuleName('income', 2)).toBe('Au prorata des revenus');
    expect(splitRuleName('custom', 2)).toBe('Parts choisies');
  });
});

describe('draftFromLine', () => {
  it('pré-remplit une nouvelle ligne avec les valeurs de départ', () => {
    expect(draftFromLine(null, { kind: 'income', owner: 'alex' })).toEqual({
      kind: 'income',
      label: '',
      amount: '',
      owner: 'alex',
      split: 'equal',
      firstShare: '50',
    });
  });

  it('reprend une ligne existante, avec la part en pourcentage', () => {
    expect(draftFromLine(courses, { kind: 'income', owner: 'alex' })).toMatchObject({
      kind: 'expense',
      amount: '450,5',
      owner: SHARED,
      split: 'custom',
      firstShare: '60',
    });
  });

  it('retrouve la même ligne après un aller-retour dans le formulaire', () => {
    expect(lineFromDraft(draftFromLine(courses, { kind: 'expense', owner: SHARED }), 'courses')).toEqual({ line: courses });
  });
});

describe('parseSharePercent', () => {
  it('lit un pourcentage saisi à la française', () => {
    expect(parseSharePercent('60')).toBe(0.6);
    expect(parseSharePercent('55,5 %')).toBe(0.555);
    expect(parseSharePercent('0')).toBe(0);
    expect(parseSharePercent('100')).toBe(1);
  });

  it('refuse une part hors de 0 à 100 % ou illisible', () => {
    expect(parseSharePercent('120')).toBeNull();
    expect(parseSharePercent('-5')).toBeNull();
    expect(parseSharePercent('soixante')).toBeNull();
    expect(parseSharePercent('')).toBeNull();
  });
});

describe('lineFromDraft', () => {
  it('crée une ligne commune partagée à parts égales', () => {
    expect(lineFromDraft(draft({ label: '  Énergie ', amount: '85,40 €' }), 'id1')).toEqual({
      line: { id: 'id1', kind: 'expense', label: 'Énergie', amount: 85.4, owner: SHARED, split: 'equal', firstShare: 0.5 },
    });
  });

  it('garde le partage au prorata', () => {
    const result = lineFromDraft(draft({ split: 'income' }), 'id1');
    expect('line' in result && result.line.split).toBe('income');
  });

  it('remet le partage par défaut sur une ligne personnelle', () => {
    expect(lineFromDraft(draft({ owner: 'alex', split: 'custom', firstShare: '70' }), 'id1')).toEqual({
      line: { id: 'id1', kind: 'expense', label: 'Énergie', amount: 85, owner: 'alex', split: 'equal', firstShare: 0.5 },
    });
  });

  it('accepte un montant nul', () => {
    expect('line' in lineFromDraft(draft({ amount: '0' }), 'id1')).toBe(true);
  });

  it('signale chaque champ à corriger', () => {
    expect(lineFromDraft(draft({ label: ' ', amount: 'beaucoup', split: 'custom', firstShare: '150' }), 'id1')).toEqual({
      errors: {
        label: 'Donnez un nom à la ligne.',
        amount: 'Indiquez un montant par mois en euros, par exemple 85 ou 9,99.',
        firstShare: 'Indiquez une part entre 0 et 100 %.',
      },
    });
  });

  it('refuse un montant négatif, un montant vide et un nom trop long', () => {
    expect(lineFromDraft(draft({ amount: '-20' }), 'id1')).toHaveProperty('errors.amount');
    expect(lineFromDraft(draft({ amount: '' }), 'id1')).toHaveProperty('errors.amount');
    expect(lineFromDraft(draft({ label: 'x'.repeat(81) }), 'id1')).toEqual({ errors: { label: '80 caractères au plus.' } });
  });

  it('ne vérifie la part choisie que pour la règle « parts choisies »', () => {
    expect('line' in lineFromDraft(draft({ split: 'equal', firstShare: 'n’importe quoi' }), 'id1')).toBe(true);
  });
});
