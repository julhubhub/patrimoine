import { describe, expect, it } from 'vitest';
import { gameState } from './game';
import { partProgress, todosOf } from './todos';
import type { AppData } from './types';

// Foyer fictif : Alex (livret avec versement prévu + PEA), Sam sans compte ni année de naissance.
function household(overrides: Partial<AppData> = {}): AppData {
  return {
    settings: {
      people: [
        { id: 'p1', name: 'Alex', birthYear: 2000 },
        { id: 'p2', name: 'Sam' },
      ],
      profile: { risk: 'balanced', emergencyMonths: 4, notes: '' },
    },
    accounts: [
      { id: 'l1', name: 'Livret A', type: 'savings', ownerId: 'p1', monthlyContribution: 300 },
      { id: 'pea', name: 'PEA', type: 'pea', ownerId: 'p1' },
    ],
    months: [
      {
        month: '2026-03',
        balances: { l1: 1500, pea: 900 },
        savedAt: '2026-04-02T10:00:00Z',
        source: 'checkin',
        done: { p1: '2026-04-02T10:00:00Z' },
      },
    ],
    budget: [],
    goals: [],
    analyses: [],
    ...overrides,
  };
}

describe('il vous manque', () => {
  it('compte les comptes déjà à jour dans le bilan du mois', () => {
    const data = household({
      months: [{ month: '2026-04', balances: { l1: 1800 }, savedAt: '', source: 'checkin', done: {} }],
    });
    expect(partProgress(data, 'p1', '2026-04')).toEqual({ updated: 1, total: 2 });
    expect(partProgress(data, 'p1', '2026-05')).toEqual({ updated: 0, total: 2 });
  });

  it('signale les versements manquants une fois sa partie validée', () => {
    const data = household();
    expect(todosOf(data, gameState(data), 'p1', '2026-03')).toEqual([{ kind: 'contributions', month: '2026-03', count: 1 }]);
    const complete = household({
      months: [{ ...household().months[0]!, contributions: { pea: 0 } }],
    });
    expect(todosOf(complete, gameState(complete), 'p1', '2026-03')).toEqual([]);
  });

  it('propose d’ajouter ses comptes et son année de naissance', () => {
    const data = household();
    expect(todosOf(data, gameState(data), 'p2', '2026-03')).toEqual([{ kind: 'accounts' }, { kind: 'birthYear' }]);
  });

  it('propose un plan d’épargne quand il n’y en a pas', () => {
    const data = household({ accounts: [{ id: 'l1', name: 'Livret A', type: 'savings', ownerId: 'p1' }] });
    expect(todosOf(data, gameState(data), 'p1', '2026-03')).toEqual([{ kind: 'plan' }]);
  });
});
