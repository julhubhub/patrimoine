import { describe, expect, it } from 'vitest';
import { addMonths } from './month';
import {
  goalProjections,
  goalsOverview,
  monthlyRate,
  PROJECTION_LIMIT_MONTHS,
  projectGoal,
  projectionStart,
  tablePoints,
  type ProjectionPoint,
} from './projection';
import type { Account, Goal, Household } from './types';

// Foyer fictif : le dernier bilan est celui de novembre 2026, et l'on est le 7 décembre 2026.
const TODAY = new Date(2026, 11, 7);

const accounts: Account[] = [
  { id: 'a-la', name: 'Livret A', type: 'savings', ownerId: 'alex' },
  { id: 's-pea', name: 'PEA', type: 'pea', ownerId: 'sam' },
  // Clôturé en octobre : son ancien solde ne compte plus.
  { id: 'a-old', name: 'Ancien livret', type: 'savings', ownerId: 'alex', closedFrom: '2026-10' },
];

const household: Household = {
  people: [
    { id: 'alex', name: 'Alex' },
    { id: 'sam', name: 'Sam' },
  ],
  accounts,
  snapshots: [
    { accountId: 'a-old', month: '2026-09', balance: 500 },
    { accountId: 'a-la', month: '2026-10', balance: 9000 },
    { accountId: 'a-la', month: '2026-11', balance: 10000 },
    { accountId: 's-pea', month: '2026-11', balance: 2000 },
  ],
};

function goal(changes: Partial<Goal>): Goal {
  return {
    id: 'g',
    name: 'Objectif',
    target: 3000,
    targetMonth: '2027-08',
    accountIds: [],
    startAmount: 0,
    monthly: 0,
    annualRate: 0,
    ...changes,
  };
}

describe('projectionStart', () => {
  it('part du dernier bilan, sinon du mois dernier', () => {
    expect(projectionStart(household, TODAY)).toBe('2026-11');
    expect(projectionStart({ ...household, snapshots: [] }, new Date(2027, 0, 15))).toBe('2026-12');
  });
});

describe('monthlyRate', () => {
  it('donne, sur douze mois, le rendement annuel', () => {
    expect((1 + monthlyRate(0.05)) ** 12).toBeCloseTo(1.05, 12);
    expect(monthlyRate(0)).toBe(0);
  });
});

describe('projectGoal', () => {
  it('ajoute chaque mois le versement prévu, sans rendement', () => {
    // 600 € déjà de côté, 150 € par mois pendant 9 mois (décembre à août) : 1 950 € pour 3 000 € visés.
    const projection = projectGoal(goal({ startAmount: 600, monthly: 150 }), household, TODAY);
    expect(projection).toMatchObject({
      from: '2026-11',
      current: 600,
      progress: 0.2,
      months: 9,
      projected: 1950,
      paidIn: 1950,
      status: 'late',
      // Il manque 2 400 € en 9 mois : 266,67 €, arrondi à l'euro supérieur.
      requiredMonthly: 267,
      // 2 400 € à 150 € par mois : 16 mois après novembre 2026.
      reachMonth: '2028-03',
    });
    expect(projection.series).toHaveLength(10);
    expect(projection.series[0]).toEqual({ month: '2026-11', value: 600 });
    expect(projection.series.at(-1)).toEqual({ month: '2027-08', value: 1950 });
  });

  it('compte les soldes des comptes liés, sauf un compte clôturé ou inconnu', () => {
    const projection = projectGoal(
      goal({ target: 15000, targetMonth: '2027-06', accountIds: ['a-la', 's-pea', 'a-old', 'inconnu'], monthly: 500 }),
      household,
      TODAY,
    );
    expect(projection.accounts.map((item) => [item.account.id, item.balance])).toEqual([
      ['a-la', 10000],
      ['s-pea', 2000],
    ]);
    // 12 000 € + 7 × 500 € = 15 500 € fin juin 2027 : en bonne voie, atteint dès mai 2027.
    expect(projection).toMatchObject({
      current: 12000,
      projected: 15500,
      status: 'on-track',
      requiredMonthly: null,
      reachMonth: '2027-05',
    });
  });

  it('applique le rendement supposé et calcule le versement minimal pour tenir la date', () => {
    const base = goal({ target: 10000, targetMonth: '2027-11', startAmount: 1000, annualRate: 0.05 });
    const projection = projectGoal(base, household, TODAY);
    // Sans versement, 1 000 € à 5 % par an pendant un an : 1 050 €.
    expect(projection.projected).toBeCloseTo(1050, 6);
    expect(projection.paidIn).toBe(1000);
    expect(projection.requiredMonthly).toBe(730);
    // 730 € par mois suffisent, 729 € non : c'est bien le minimum à l'euro près.
    expect(projectGoal({ ...base, monthly: 730 }, household, TODAY).status).toBe('on-track');
    expect(projectGoal({ ...base, monthly: 729 }, household, TODAY).status).toBe('late');
  });

  it('reconnaît un objectif déjà atteint', () => {
    const projection = projectGoal(goal({ target: 5000, accountIds: ['a-la'] }), household, TODAY);
    expect(projection).toMatchObject({
      status: 'reached',
      progress: 1,
      requiredMonthly: null,
      reachMonth: '2026-11',
    });
  });

  it('signale une date passée sans que le montant soit réuni', () => {
    for (const targetMonth of ['2026-10', '2026-11']) {
      const projection = projectGoal(goal({ targetMonth, startAmount: 100, monthly: 50 }), household, TODAY);
      expect(projection).toMatchObject({ status: 'past', months: 0, projected: 100, requiredMonthly: null });
      expect(projection.series).toHaveLength(1);
    }
    // Bilan en retard : le mois visé (octobre) est passé même s'il reste des mois depuis le dernier bilan.
    const stale = { ...household, snapshots: household.snapshots.filter((item) => item.month < '2026-10') };
    expect(projectGoal(goal({ targetMonth: '2026-11' }), stale, TODAY).status).toBe('past');
  });

  it('ne trouve pas de date d’atteinte sans versement ni rendement', () => {
    const projection = projectGoal(goal({ target: 900, targetMonth: '2027-02' }), household, TODAY);
    expect(projection).toMatchObject({ status: 'late', reachMonth: null, requiredMonthly: 300 });
  });

  it('part du montant hors comptes quand il n’y a encore aucun bilan', () => {
    const projection = projectGoal(
      goal({ accountIds: ['a-la'], startAmount: 250 }),
      { ...household, snapshots: [] },
      TODAY,
    );
    expect(projection).toMatchObject({ from: '2026-11', current: 250, accounts: [] });
  });

  it('arrête la courbe à 50 ans, mais calcule le montant à la date visée', () => {
    const far = addMonths('2026-11', PROJECTION_LIMIT_MONTHS + 100);
    const projection = projectGoal(goal({ target: 1e9, targetMonth: far, monthly: 10 }), household, TODAY);
    expect(projection.months).toBe(PROJECTION_LIMIT_MONTHS + 100);
    expect(projection.series).toHaveLength(PROJECTION_LIMIT_MONTHS + 1);
    expect(projection.projected).toBe(7000);
  });
});

describe('goalProjections et goalsOverview', () => {
  const goals: Goal[] = [
    goal({ id: 'loin', name: 'Apport', target: 40000, targetMonth: '2030-12', monthly: 250 }),
    goal({ id: 'passe', name: 'Ancien', targetMonth: '2026-06', monthly: 80 }),
    goal({ id: 'atteint', name: 'Précaution', target: 5000, targetMonth: '2027-06', accountIds: ['a-la'], monthly: 100 }),
    goal({ id: 'proche', name: 'Voyage', startAmount: 1800, monthly: 150 }),
  ];

  it('classe les objectifs du plus proche au plus lointain', () => {
    expect(goalProjections(goals, household, TODAY).map((item) => item.goal.id)).toEqual([
      'passe',
      'atteint',
      'proche',
      'loin',
    ]);
  });

  it('compte les objectifs par état et additionne les versements de ceux qui ne sont pas passés', () => {
    expect(goalsOverview(goalProjections(goals, household, TODAY))).toEqual({
      counts: { reached: 1, 'on-track': 1, late: 1, past: 1 },
      plannedMonthly: 500,
    });
  });
});

describe('tablePoints', () => {
  function series(length: number): ProjectionPoint[] {
    return Array.from({ length }, (_, index) => ({ month: addMonths('2026-11', index), value: index }));
  }

  it('garde chaque mois sur un an au plus', () => {
    expect(tablePoints(series(10))).toHaveLength(10);
    expect(tablePoints(series(13))).toHaveLength(13);
  });

  it('garde ensuite un point par an, et toujours le mois visé', () => {
    expect(tablePoints(series(49)).map((point) => point.value)).toEqual([0, 12, 24, 36, 48]);
    expect(tablePoints(series(50)).map((point) => point.value)).toEqual([0, 12, 24, 36, 48, 49]);
  });
});
