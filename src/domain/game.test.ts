import { describe, expect, it } from 'vitest';
import { gameState, levelOf, levelsBefore, plansByPerson, withGameStart, xpForLevel } from './game';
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

describe('départ du jeu (repartir au niveau 1)', () => {
  it('ne donne de l’XP qu’à partir du mois de départ, sans rien effacer', () => {
    const base = household();
    const all = gameState(base);
    const restarted = gameState({ ...base, settings: { ...base.settings!, gameStart: '2026-03' } });
    expect(restarted.months.map((item) => item.month)).toEqual(['2026-03']);
    // Mars rapporte la même chose qu'avant, sauf la série (elle repart de zéro au départ du jeu).
    expect(gainsOf(restarted, '2026-03', 'p2')).toEqual(
      gainsOf(all, '2026-03', 'p2')?.filter(([reason]) => reason !== 'streak'),
    );
    // L'XP totale se limite à celle de mars : février et janvier ne comptent plus.
    expect(restarted.players.map((player) => player.xp)).toEqual(restarted.months[0]?.players.map((player) => player.xp));
    expect(restarted.players[1]!.xp).toBeLessThan(all.players[1]!.xp);
    expect(restarted.players.map((player) => player.streak)).toEqual([0, 1]);
  });

  it('remet tout le monde au niveau 1 tant qu’aucun bilan n’est fait depuis le départ', () => {
    const base = household();
    const state = gameState({ ...base, settings: { ...base.settings!, gameStart: '2026-11' } });
    expect(state.months).toEqual([]);
    expect(state.players.map((player) => [player.xp, player.level])).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });
});

describe('withGameStart', () => {
  it('fixe puis retire le départ du jeu', () => {
    const settings = household().settings!;
    const set = withGameStart(settings, '2026-11');
    expect(set.gameStart).toBe('2026-11');
    expect(settings.gameStart).toBeUndefined();
    expect('gameStart' in withGameStart(set, null)).toBe(false);
  });
});

describe('Cap de l’année tenu', () => {
  // Alex : 300 €/mois prévus, soit un cap de 3 600 €. Décembre 2026 : 3 600 € mis de côté depuis janvier.
  function capYear(gameStart?: string): AppData {
    const base = household({
      months: [
        { month: '2025-12', balances: { l1: 0, l2: 0 }, savedAt: '2026-01-02T10:00:00Z', source: 'checkin' },
        { month: '2026-11', balances: { l1: 3000, l2: 100 }, savedAt: '2026-12-02T10:00:00Z', source: 'checkin' },
        { month: '2026-12', balances: { l1: 3600, l2: 200 }, savedAt: '2027-01-03T10:00:00Z', source: 'checkin' },
      ],
      analyses: [],
      // Sans le PEA : deux bilans espacés de onze mois ne séparent pas l'épargne des marchés sur un placement.
      accounts: [
        { id: 'l1', name: 'Livret A', type: 'savings', ownerId: 'p1', monthlyContribution: 300 },
        { id: 'l2', name: 'Livret A', type: 'savings', ownerId: 'p2', monthlyContribution: 200 },
      ],
    });
    return gameStart === undefined ? base : { ...base, settings: { ...base.settings!, gameStart } };
  }

  it('rapporte +500 XP au bilan de décembre à qui a tenu son cap', () => {
    const state = gameState(capYear());
    const decemberReasons = (personId: string) =>
      state.months.find((item) => item.month === '2026-12')?.gains.filter((gain) => gain.personId === personId).map((gain) => gain.reason);
    expect(decemberReasons('p1')).toContain('cap');
    expect(state.months.find((item) => item.month === '2026-12')?.gains.find((gain) => gain.reason === 'cap')?.xp).toBe(500);
    expect(decemberReasons('p2')).not.toContain('cap');
    expect(decemberReasons('p1')?.length).toBeGreaterThan(0);
    expect(state.months.find((item) => item.month === '2026-11')?.gains.some((gain) => gain.reason === 'cap')).toBe(false);
  });

  it('ne rapporte rien pour une année commencée avant le départ du jeu', () => {
    const state = gameState(capYear('2026-11'));
    expect(state.months.flatMap((item) => item.gains).some((gain) => gain.reason === 'cap')).toBe(false);
  });
});
