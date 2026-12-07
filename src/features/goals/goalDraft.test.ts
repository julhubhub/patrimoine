import { describe, expect, it } from 'vitest';
import type { Goal } from '../../domain/types';
import { draftFromGoal, goalFromDraft, parseRatePercent, previewGoal, type GoalDraft } from './goalDraft';

// Objectif fictif.
const apport: Goal = {
  id: 'apport',
  name: 'Apport',
  target: 40000,
  targetMonth: '2030-12',
  accountIds: ['s-pea', 's-av'],
  startAmount: 0,
  monthly: 250,
  annualRate: 0.015,
};

const OPTIONS = { now: '2026-12', accountIds: ['s-pea', 's-av', 'a-la'] };

function draft(changes: Partial<GoalDraft>): GoalDraft {
  return { ...draftFromGoal(apport, '2027-12'), ...changes };
}

describe('draftFromGoal', () => {
  it('reprend l’objectif modifié, rendement en %', () => {
    expect(draftFromGoal(apport, '2027-12')).toEqual({
      name: 'Apport',
      target: '40000',
      targetMonth: '2030-12',
      accountIds: ['s-pea', 's-av'],
      startAmount: '',
      monthly: '250',
      rate: '1,5',
    });
  });

  it('part de 0 % de rendement pour un nouvel objectif', () => {
    expect(draftFromGoal(null, '2027-12')).toEqual({
      name: '',
      target: '',
      targetMonth: '2027-12',
      accountIds: [],
      startAmount: '',
      monthly: '',
      rate: '0',
    });
  });
});

describe('parseRatePercent', () => {
  it('lit un pourcentage à la française', () => {
    expect(parseRatePercent('3')).toBe(0.03);
    expect(parseRatePercent('1,5')).toBe(0.015);
    expect(parseRatePercent(' 2 % ')).toBe(0.02);
    expect(parseRatePercent('-1')).toBe(-0.01);
    expect(parseRatePercent('')).toBe(0);
  });

  it('refuse un texte ou un rendement hors de -50 à 50 %', () => {
    expect(parseRatePercent('beaucoup')).toBeNull();
    expect(parseRatePercent('51')).toBeNull();
    expect(parseRatePercent('-60')).toBeNull();
  });
});

describe('goalFromDraft', () => {
  it('rend l’objectif saisi, sans le compte qui n’est plus proposé', () => {
    const result = goalFromDraft(
      draft({ name: '  Apport  ', accountIds: ['s-pea', 'clos'], startAmount: '1 200', monthly: '', rate: '' }),
      'apport',
      OPTIONS,
    );
    expect(result).toEqual({
      goal: { ...apport, accountIds: ['s-pea'], startAmount: 1200, monthly: 0, annualRate: 0 },
    });
  });

  it('signale chaque champ à corriger', () => {
    const result = goalFromDraft(
      draft({ name: ' ', target: '0', targetMonth: '2026-11', startAmount: '-5', monthly: 'cent', rate: '80' }),
      'apport',
      OPTIONS,
    );
    expect(result).toEqual({
      errors: {
        name: 'Donnez un nom à l’objectif.',
        target: 'Indiquez le montant visé en euros, par exemple 15000.',
        targetMonth: 'Choisissez le mois en cours ou un mois à venir.',
        startAmount: 'Indiquez un montant en euros, ou laissez vide.',
        monthly: 'Indiquez un versement par mois en euros, par exemple 150, ou laissez vide.',
        rate: 'Indiquez un pourcentage entre -50 et 50, par exemple 2, ou 0.',
      },
    });
  });

  it('accepte le mois en cours, mais refuse un montant trop grand pour être relu', () => {
    expect('goal' in goalFromDraft(draft({ targetMonth: '2026-12' }), 'apport', OPTIONS)).toBe(true);
    expect(goalFromDraft(draft({ target: '20000000000' }), 'apport', OPTIONS)).toEqual({
      errors: { target: 'Indiquez le montant visé en euros, par exemple 15000.' },
    });
  });
});

describe('previewGoal', () => {
  it('attend un montant visé valable', () => {
    expect(previewGoal(draft({ target: '' }))).toBeNull();
    expect(previewGoal(draft({ target: '-3' }))).toBeNull();
  });

  it('compte pour 0 un champ facultatif mal rempli', () => {
    expect(previewGoal(draft({ monthly: 'cent', startAmount: '300', rate: 'x' }))).toMatchObject({
      target: 40000,
      monthly: 0,
      startAmount: 300,
      annualRate: 0,
    });
  });
});
