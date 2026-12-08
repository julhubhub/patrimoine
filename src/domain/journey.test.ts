import { describe, expect, it } from 'vitest';
import { JOURNEY, journeyOf, projectPath, requiredMonthly } from './journey';
import type { AppData } from './types';

function household(overrides: Partial<AppData> = {}): AppData {
  return {
    settings: {
      people: [
        { id: 'p1', name: 'Alex', birthYear: 2001 },
        { id: 'p2', name: 'Sam', birthYear: 2000 },
      ],
      profile: { risk: 'dynamic', emergencyMonths: 4, notes: '' },
    },
    accounts: [
      { id: 'l1', name: 'Livret A', type: 'savings', ownerId: 'p1', monthlyContribution: 1000 },
      { id: 'l2', name: 'PEA', type: 'pea', ownerId: 'p2', monthlyContribution: 500 },
    ],
    months: [
      { month: '2026-10', balances: { l1: 20_000, l2: 20_000 }, savedAt: '', source: 'import' },
      { month: '2026-11', balances: { l1: 30_000, l2: 30_000 }, savedAt: '', source: 'checkin' },
    ],
    budget: [],
    goals: [],
    analyses: [],
    ...overrides,
  };
}

describe('projectPath', () => {
  it('fait fructifier le capital à 5 % par an', () => {
    expect(projectPath(1000, 0, 12).at(-1)).toBeCloseTo(1050, 6);
  });

  it('augmente les versements de 3 % chaque année', () => {
    const path = projectPath(0, 100, 13);
    const rate = 1.05 ** (1 / 12) - 1;
    expect((path[12] ?? 0) - (path[11] ?? 0) * (1 + rate)).toBeCloseTo(103, 6);
  });
});

describe('requiredMonthly', () => {
  it('trouve le versement qui atteint exactement le cap', () => {
    const monthly = requiredMonthly(50_000, 2_000_000, 288);
    expect(projectPath(50_000, monthly, 288).at(-1)).toBeCloseTo(2_000_000, 0);
  });

  it('ne demande rien quand le capital suffit déjà', () => {
    expect(requiredMonthly(3_000_000, 2_000_000, 120)).toBe(0);
  });
});

describe('journeyOf', () => {
  it('part du dernier bilan, vise les 50 ans de la personne la plus âgée', () => {
    const journey = journeyOf(household());
    expect(journey).toMatchObject({
      month: '2026-11',
      total: 60_000,
      target: JOURNEY.target,
      progress: 0.03,
      targetMonth: '2050-12',
      plannedMonthly: 1500,
    });
    expect(journey?.requiredMonthly).toBeCloseTo(requiredMonthly(60_000, 2_000_000, 289), 6);
    expect(journey?.targetInTodayEuros).toBeCloseTo(2_000_000 / 1.02 ** (289 / 12), 0);
  });

  it('date les étapes atteintes et estime les suivantes au rythme prévu', () => {
    const milestones = journeyOf(household())?.milestones ?? [];
    expect(milestones.slice(0, 4)).toEqual([
      { amount: 10_000, reachedMonth: '2026-10', estimatedMonth: null },
      { amount: 25_000, reachedMonth: '2026-10', estimatedMonth: null },
      { amount: 50_000, reachedMonth: '2026-11', estimatedMonth: null },
      { amount: 100_000, reachedMonth: null, estimatedMonth: expect.stringMatching(/^2028-/) as string },
    ]);
  });

  it('sans année de naissance, ne fixe pas de date', () => {
    const data = household({
      settings: { people: [{ id: 'p1', name: 'Alex' }, { id: 'p2', name: 'Sam' }], profile: household().settings!.profile },
    });
    expect(journeyOf(data)).toMatchObject({ targetMonth: null, requiredMonthly: null, targetInTodayEuros: null });
  });

  it('sans épargne prévue, le cap peut être hors d’atteinte', () => {
    const data = household({ accounts: household().accounts.map((account) => ({ ...account, monthlyContribution: 0 })) });
    expect(journeyOf(data)?.projectedMonth).toBeNull();
  });

  it('ne trace rien sans bilan', () => {
    expect(journeyOf(household({ months: [] }))).toBeNull();
  });
});
