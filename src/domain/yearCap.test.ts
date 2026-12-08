import { describe, expect, it } from 'vitest';
import { capCounts, capGoal, capReached, sumCaps, withYearCap, yearCapOf } from './yearCap';
import type { AppData, MonthRecord } from './types';

// Foyer fictif : Alex met de côté sur un livret (plan de 300 €/mois), Sam sur un autre.
function record(month: string, l1: number, l2 = 0): MonthRecord {
  return { month, balances: { l1, l2 }, savedAt: `${month}-28T10:00:00Z`, source: 'checkin' };
}

function household(months: MonthRecord[], yearCaps?: Record<string, Record<string, number>>): AppData {
  return {
    settings: {
      people: [
        { id: 'p1', name: 'Alex' },
        { id: 'p2', name: 'Sam' },
      ],
      profile: { risk: 'balanced', emergencyMonths: 4, notes: '' },
      ...(yearCaps === undefined ? {} : { yearCaps }),
    },
    accounts: [
      { id: 'l1', name: 'Livret A', type: 'savings', ownerId: 'p1' },
      { id: 'l2', name: 'LDDS', type: 'savings', ownerId: 'p2' },
    ],
    months,
    budget: [],
    goals: [],
    analyses: [],
  };
}

describe('capGoal', () => {
  it('prend l’épargne prévue × 12, sauf cap choisi à la main pour l’année', () => {
    const data = household([], { '2027': { p1: 5000 } });
    expect(capGoal(data, 'p1', 2026, 300)).toEqual({ goal: 3600, custom: false });
    expect(capGoal(data, 'p1', 2027, 300)).toEqual({ goal: 5000, custom: true });
    expect(capGoal(data, 'p2', 2027, -50)).toEqual({ goal: 0, custom: false });
  });
});

describe('yearCapOf', () => {
  it('cumule l’épargne depuis janvier et trouve depuis quand on est en avance', () => {
    // Rythme prévu : 300 € par mois. Janvier +200 (en retard), février +500 (700 ≥ 600), mars +300 (1 000 ≥ 900).
    const data = household([record('2025-12', 1000), record('2026-01', 1200), record('2026-02', 1700), record('2026-03', 2000)]);
    const cap = yearCapOf(data, 'p1', 2026, 300);
    expect(cap.goal).toBe(3600);
    expect(cap.points.map((point) => [point.month, point.saved, point.expected])).toEqual([
      ['2026-01', 200, 300],
      ['2026-02', 700, 600],
      ['2026-03', 1000, 900],
    ]);
    expect(cap.saved).toBe(1000);
    expect(cap.expected).toBe(900);
    expect(cap.through).toBe('2026-03');
    expect(cap.aheadSince).toBe('2026-02');
    expect(cap.unknown).toBe(0);
  });

  it('compte pile le rythme comme « à l’heure », et perd l’avance au premier mois en retard', () => {
    const onPace = household([record('2025-12', 0), record('2026-01', 300), record('2026-02', 600)]);
    expect(yearCapOf(onPace, 'p1', 2026, 300).aheadSince).toBe('2026-01');
    const late = household([record('2025-12', 0), record('2026-01', 400), record('2026-02', 500)]);
    expect(yearCapOf(late, 'p1', 2026, 300).aheadSince).toBeNull();
  });

  it('ne compte que les comptes de la personne', () => {
    const data = household([record('2025-12', 0, 0), record('2026-01', 100, 900)]);
    expect(yearCapOf(data, 'p1', 2026, 300).saved).toBe(100);
    expect(yearCapOf(data, 'p2', 2026, 300).saved).toBe(900);
  });

  it('attend le premier bilan de l’année', () => {
    const cap = yearCapOf(household([record('2026-12', 0)]), 'p1', 2027, 300);
    expect(cap).toMatchObject({ through: null, saved: 0, expected: 0, aheadSince: null, points: [] });
  });

  it('compte pour 0 un bilan dont l’épargne est inconnue (premier bilan, sans point de départ)', () => {
    const cap = yearCapOf(household([record('2026-01', 500), record('2026-02', 900)]), 'p1', 2026, 300);
    expect(cap.unknown).toBe(1);
    expect(cap.saved).toBe(400);
  });

  it('n’a pas d’avance sans cap', () => {
    const cap = yearCapOf(household([record('2025-12', 0), record('2026-01', 100)]), 'p1', 2026, 0);
    expect(cap.goal).toBe(0);
    expect(cap.aheadSince).toBeNull();
    expect(capReached(cap)).toBe(false);
  });
});

describe('capReached, capCounts et sumCaps', () => {
  it('dit si le cap est atteint', () => {
    const data = household([record('2025-12', 0), record('2026-12', 3600)]);
    expect(capReached(yearCapOf(data, 'p1', 2026, 300))).toBe(true);
    expect(capReached(yearCapOf(data, 'p1', 2026, 301))).toBe(false);
  });

  it('ne compte le bonus que pour une année entière dans le jeu', () => {
    expect(capCounts(undefined, 2026)).toBe(true);
    expect(capCounts('2026-11', 2026)).toBe(false);
    expect(capCounts('2026-11', 2027)).toBe(true);
    expect(capCounts('2027-01', 2027)).toBe(true);
  });

  it('additionne les caps du foyer', () => {
    const data = household([record('2025-12', 0, 0), record('2026-01', 400, 100)]);
    const caps = [yearCapOf(data, 'p1', 2026, 300), yearCapOf(data, 'p2', 2026, 200)];
    expect(sumCaps(caps)).toEqual({ goal: 6000, saved: 500, expected: 500 });
  });
});

describe('withYearCap', () => {
  it('fixe puis efface un cap sans toucher aux autres', () => {
    const settings = household([], { '2027': { p2: 4000 } }).settings!;
    const set = withYearCap(settings, 2027, 'p1', 5000);
    expect(set.yearCaps).toEqual({ '2027': { p1: 5000, p2: 4000 } });
    expect(settings.yearCaps).toEqual({ '2027': { p2: 4000 } });
    const cleared = withYearCap(withYearCap(set, 2027, 'p1', null), 2027, 'p2', null);
    expect(cleared.yearCaps).toBeUndefined();
    expect(cleared.people).toBe(settings.people);
  });
});
