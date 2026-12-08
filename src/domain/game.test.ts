import { describe, expect, it } from 'vitest';
import { gameState, levelOf, levelsBefore, plansByPerson, xpForLevel } from './game';
import type { AppData } from './types';

// Foyer fictif : Alex (livret avec 300 €/mois prévus + PEA) et Sam (livret avec 200 €/mois prévus).
function household(overrides: Partial<AppData> = {}): AppData {
  return {
    settings: {
      people: [
        { id: 'p1', name: 'Alex', birthYear: 2000 },
        { id: 'p2', name: 'Sam', birthYear: 2001 },
      ],
      profile: { risk: 'dynamic', emergencyMonths: 4, notes: '' },
    },
    accounts: [
      { id: 'l1', name: 'Livret A', type: 'savings', ownerId: 'p1', monthlyContribution: 300 },
      { id: 'pea', name: 'PEA', type: 'pea', ownerId: 'p1' },
      { id: 'l2', name: 'Livret A', type: 'savings', ownerId: 'p2', monthlyContribution: 200 },
    ],
    months: [
      { month: '2026-01', balances: { l1: 1000, pea: 1000, l2: 500 }, savedAt: '2026-02-20T10:00:00Z', source: 'import' },
      {
        month: '2026-02',
        balances: { l1: 1300, pea: 1000, l2: 700 },
        contributions: { pea: 0 },
        savedAt: '2026-03-03T10:00:00Z',
        source: 'checkin',
      },
      {
        month: '2026-03',
        balances: { l1: 1500, pea: 900, l2: 900 },
        contributions: { pea: 0 },
        savedAt: '2026-04-20T10:00:00Z',
        source: 'checkin',
      },
    ],
    budget: [],
    goals: [],
    analyses: [
      {
        month: '2026-03',
        createdAt: '',
        result: {
          summary: 'Ok',
          points: [],
          verdicts: [],
          actions: [
            { title: 'Ouvrir un PEA', detail: '' },
            { title: 'Alléger', detail: '' },
          ],
        },
        responses: ['done', null],
      },
    ],
    ...overrides,
  };
}

function gainsOf(state: ReturnType<typeof gameState>, month: string, personId: string) {
  return state.months
    .find((item) => item.month === month)
    ?.gains.filter((gain) => gain.personId === personId)
    .map((gain) => [gain.reason, gain.xp]);
}

describe('niveaux', () => {
  it('demande 250 XP de plus à chaque niveau', () => {
    expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 250, 750, 1500]);
    expect(levelOf(0)).toEqual({ level: 1, start: 0, next: 250 });
    expect(levelOf(749)).toEqual({ level: 2, start: 250, next: 750 });
    expect(levelOf(750)).toEqual({ level: 3, start: 750, next: 1500 });
  });
});

describe('gameState', () => {
  it('lit le plan de chacun dans le budget (versements des comptes)', () => {
    expect(plansByPerson(household(), '2026-03')).toEqual(new Map([['p1', 300], ['p2', 200]]));
  });

  it('donne moins d’XP à un mois repris de l’Excel', () => {
    const state = gameState(household());
    expect(gainsOf(state, '2026-01', 'p1')).toEqual([['imported', 50]]);
  });

  it('récompense le bilan fait tôt et le plan tenu, au prorata de son propre plan', () => {
    const state = gameState(household());
    // Les deux plans tenus en février : « mois parfait à deux » en plus (tableau des quêtes).
    expect(gainsOf(state, '2026-02', 'p1')).toEqual([['checkin', 100], ['early', 50], ['savings', 200], ['duo', 100]]);
    expect(gainsOf(state, '2026-02', 'p2')).toEqual([['checkin', 100], ['early', 50], ['savings', 200], ['duo', 100]]);
    expect(state.months[1]?.allKept).toBe(true);
  });

  it('récompense le sang-froid quand les placements baissent, jamais leur hausse', () => {
    const state = gameState(household());
    // Alex : 200 € mis de côté sur 300 prévus (133 XP), PEA −10 % sans retrait : sang-froid.
    expect(gainsOf(state, '2026-03', 'p1')).toEqual([['checkin', 100], ['savings', 133], ['calm', 150], ['quest', 200]]);
    const rising = household({
      months: household().months.map((record) =>
        record.month === '2026-03' ? { ...record, balances: { ...record.balances, pea: 1500 } } : record,
      ),
    });
    expect(gainsOf(gameState(rising), '2026-03', 'p1')).toEqual([['checkin', 100], ['savings', 133], ['quest', 200]]);
  });

  it('compte les séries de plans tenus, sans rien retirer quand elles cassent', () => {
    const state = gameState(household());
    expect(gainsOf(state, '2026-03', 'p2')).toEqual([['checkin', 100], ['savings', 200], ['streak', 50], ['quest', 200]]);
    const sam = state.players.find((player) => player.personId === 'p2');
    expect(sam).toMatchObject({ streak: 2, bestStreak: 2 });
    const alex = state.players.find((player) => player.personId === 'p1');
    expect(alex).toMatchObject({ streak: 0, bestStreak: 1 });
    expect(state.months[2]?.allKept).toBe(false);
  });

  it('additionne l’XP et en déduit le niveau', () => {
    const state = gameState(household());
    expect(state.players.map((player) => [player.personId, player.xp, player.level])).toEqual([
      ['p1', 1083, 3],
      ['p2', 1050, 3],
    ]);
    expect(levelsBefore(state, '2026-03')).toEqual(new Map([['p1', 2], ['p2', 2]]));
  });

  it('sans plan d’épargne, donne 1 XP par 10 € mis de côté', () => {
    const data = household({
      accounts: household().accounts.map((account) => ({ ...account, monthlyContribution: undefined })),
    });
    expect(gainsOf(gameState(data), '2026-02', 'p1')).toEqual([['checkin', 100], ['early', 50], ['savings', 30]]);
    expect(gameState(data).months[1]?.allKept).toBe(false);
  });

  it('ne donne rien d’autre que le bilan quand l’épargne ne se sépare pas des marchés', () => {
    const data = household({
      months: household().months.map((record) => (record.month === '2026-02' ? { ...record, contributions: {} } : record)),
    });
    expect(gainsOf(gameState(data), '2026-02', 'p1')).toEqual([['checkin', 100], ['early', 50]]);
  });

  it('ne donne l’XP du bilan qu’à qui a validé sa partie', () => {
    const data = household({
      months: household().months.map((record) =>
        record.month === '2026-02' ? { ...record, done: { p1: '2026-03-10T10:00:00Z' } } : record,
      ),
    });
    const state = gameState(data);
    // Alex a validé le 10 mars : pas de bonus « avant le 5 », pas de mois parfait à deux.
    expect(gainsOf(state, '2026-02', 'p1')).toEqual([['checkin', 100], ['savings', 200]]);
    expect(gainsOf(state, '2026-02', 'p2')).toEqual([]);
    expect(state.months[1]?.players.map((player) => [player.done, player.kept])).toEqual([
      [true, true],
      [false, null],
    ]);
    expect(state.months[1]?.allKept).toBe(false);
  });

  it('compte un ancien bilan (sans parties validées) comme fait par tout le monde', () => {
    const state = gameState(household());
    expect(state.months[1]?.players.every((player) => player.done)).toBe(true);
    expect(state.months[0]?.players.some((player) => player.done)).toBe(false);
  });

  it('fonctionne sans bilan', () => {
    expect(gameState(household({ months: [], analyses: [] }))).toMatchObject({
      months: [],
      players: [{ xp: 0, level: 1 }, { xp: 0, level: 1 }],
    });
  });
});
