import { describe, expect, it } from 'vitest';
import type { GoalProjection } from '../../domain/projection';
import type { Goal, Person } from '../../domain/types';
import {
  catchUpText,
  fundingText,
  overviewText,
  projectionText,
  rateText,
  statusCount,
  targetText,
} from './goalText';

// Données fictives.
const alex: Person = { id: 'alex', name: 'Alex' };
const sam: Person = { id: 'sam', name: 'Sam' };

const voyage: Goal = {
  id: 'voyage',
  name: 'Voyage',
  target: 3000,
  targetMonth: '2027-08',
  accountIds: [],
  startAmount: 600,
  monthly: 150,
  annualRate: 0,
};

// 600 € de côté, 150 € par mois : 1 950 € prévus fin août 2027 pour 3 000 € visés.
function projection(changes: Partial<GoalProjection> = {}, goal: Partial<Goal> = {}): GoalProjection {
  return {
    goal: { ...voyage, ...goal },
    from: '2026-11',
    accounts: [],
    current: 600,
    progress: 0.2,
    months: 9,
    projected: 1950,
    paidIn: 1950,
    status: 'late',
    requiredMonthly: 267,
    reachMonth: '2028-03',
    series: [],
    ...changes,
  };
}

// Intl écrit les milliers avec une espace fine insécable et « € » après une espace insécable : on les normalise.
function plain(text: string | null): string {
  return (text ?? '').replace(/[  ]/g, ' ');
}

describe('statusCount', () => {
  it('accorde « atteint » au pluriel', () => {
    expect(statusCount('reached', 1)).toBe('1 atteint');
    expect(statusCount('reached', 2)).toBe('2 atteints');
    expect(statusCount('on-track', 2)).toBe('2 en bonne voie');
    expect(statusCount('past', 1)).toBe('1 à la date dépassée');
  });
});

describe('targetText', () => {
  it('donne le montant, le mois visé et le temps qui reste', () => {
    expect(plain(targetText(voyage, '2026-12'))).toBe('3 000 € pour fin août 2027, dans 8 mois');
    expect(plain(targetText({ ...voyage, targetMonth: '2030-12' }, '2026-12'))).toBe('3 000 € pour fin décembre 2030, dans 4 ans');
    expect(plain(targetText(voyage, '2027-08'))).toBe('3 000 € pour fin août 2027');
  });
});

describe('projectionText et catchUpText', () => {
  it('chiffre le retard et ce qu’il faudrait verser', () => {
    expect(plain(projectionText(projection()))).toBe('Au rythme prévu : 1 950 € fin août 2027. Il manquerait 1 050 €.');
    expect(plain(catchUpText(projection()))).toBe(
      'Pour tenir la date : 267 € par mois au lieu de 150 €. Sinon, au rythme prévu, il serait atteint en mars 2028.',
    );
    expect(plain(catchUpText(projection({ reachMonth: null }, { monthly: 0 })))).toBe(
      'Pour tenir la date : 267 € par mois. Au rythme prévu, il ne serait pas atteint d’ici 50 ans.',
    );
  });

  it('montre la part du rendement supposé et l’avance', () => {
    const onTrack = projection({ status: 'on-track', projected: 3180.4, paidIn: 3150, requiredMonthly: null, reachMonth: '2027-07' });
    expect(plain(projectionText(onTrack))).toBe(
      'Au rythme prévu : 3 180 € fin août 2027, dont 30 € de rendement supposé. Montant atteint dès juillet 2027.',
    );
    expect(catchUpText(onTrack)).toBeNull();
    expect(plain(projectionText(projection({ projected: 1800 })))).toBe(
      'Au rythme prévu : 1 800 € fin août 2027, après 150 € de baisse supposée. Il manquerait 1 200 €.',
    );
  });

  it('décrit un objectif atteint ou à la date passée', () => {
    expect(plain(projectionText(projection({ status: 'reached', current: 3200 })))).toBe(
      'Montant réuni : 3 200 € pour 3 000 € visés.',
    );
    const past = projection({ status: 'past', months: 0, requiredMonthly: null }, { targetMonth: '2026-09' });
    expect(plain(projectionText(past))).toBe('La date visée est passée : 600 € réunis sur 3 000 €.');
    expect(plain(catchUpText(past))).toBe('Au rythme prévu, le montant serait réuni en mars 2028 : choisissez une nouvelle date.');
  });
});

describe('fundingText', () => {
  const livret = { account: { id: 'a-la', name: 'Livret A', type: 'savings' as const, ownerId: 'alex' }, balance: 9800 };
  const ldds = { account: { id: 's-ldds', name: 'LDDS', type: 'savings' as const, ownerId: 'sam' }, balance: 5500 };

  it('nomme les comptes, leur titulaire et l’argent mis de côté ailleurs', () => {
    expect(plain(fundingText(projection({ accounts: [livret, ldds] }), [alex, sam]))).toBe(
      'Livret A d’Alex (9 800 €), LDDS de Sam (5 500 €) et 600 € mis de côté ailleurs',
    );
    expect(plain(fundingText(projection({ accounts: [livret] }, { startAmount: 0 }), [alex]))).toBe('Livret A (9 800 €)');
  });

  it('distingue des comptes sans solde d’un objectif sans rien', () => {
    expect(fundingText(projection({}, { startAmount: 0, accountIds: ['a-la'] }), [alex])).toBe(
      'Les comptes liés n’ont pas encore de solde.',
    );
    expect(fundingText(projection({}, { startAmount: 0 }), [alex])).toBe('Rien pour l’instant.');
  });
});

describe('rateText', () => {
  it('écrit le rendement supposé', () => {
    expect(plain(rateText(0.015))).toBe('1,5 % par an');
    expect(plain(rateText(0.04))).toBe('4 % par an');
    expect(rateText(0)).toBe('Aucun (0 %)');
  });
});

describe('overviewText', () => {
  it('compare les versements des objectifs à l’épargne prévue', () => {
    const fine = overviewText(700, 780);
    expect(fine.over).toBe(false);
    expect(plain(fine.text)).toBe('Vos objectifs prévoient 700 € de versements par mois, sur 780 € d’épargne prévus au budget.');
    const over = overviewText(900, 780);
    expect(over.over).toBe(true);
    expect(plain(over.text)).toContain('plus que les 780 € d’épargne prévus au budget');
    expect(overviewText(700, 0).text).toContain('Ajoutez votre épargne prévue au budget');
    expect(overviewText(0, 780).text).toBe('Aucun versement mensuel n’est prévu pour vos objectifs en cours.');
  });
});
