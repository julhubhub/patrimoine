import { describe, expect, it } from 'vitest';
import { gameState, type GameMonth } from './game';
import { toHousehold } from './household';
import { boardCounts, boardFor, questBoard } from './questBoard';
import {
  adviceQuestAt,
  adviceQuestProgress,
  bossOf,
  questGains,
  quarterStart,
  QUEST_XP,
  seasonChallenges,
  semesterStart,
} from './quests';
import type { AppData, Goal } from './types';

// Foyer fictif : Alex (livret 300 €/mois prévus + PEA) et Sam (livret 200 €/mois prévus), 1 000 € de dépenses communes.
// Épargne de précaution visée : 4 mois de dépenses, soit 4 000 € sur les livrets.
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
    budget: [{ id: 'b1', kind: 'expense', label: 'Loyer', amount: 1000, owner: 'shared', split: 'equal', firstShare: 0.5 }],
    goals: [],
    analyses: [],
    ...overrides,
  };
}

const trip: Goal = {
  id: 'g1',
  name: 'Voyage',
  target: 3000,
  targetMonth: '2026-12',
  accountIds: ['l2'],
  startAmount: 0,
  monthly: 200,
  annualRate: 0,
};

function played(month: string, kept: [boolean, boolean], done: [boolean, boolean] = [true, true]): GameMonth {
  return {
    month,
    source: 'checkin',
    players: [
      { personId: 'p1', xp: 0, ratio: null, saved: null, kept: kept[0], streak: 0, done: done[0] },
      { personId: 'p2', xp: 0, ratio: null, saved: null, kept: kept[1], streak: 0, done: done[1] },
    ],
    gains: [],
    allKept: kept[0] && kept[1],
  };
}

describe('quarterStart et semesterStart', () => {
  it('ramènent un mois au début de son trimestre et de sa saison', () => {
    expect(quarterStart('2026-01')).toBe('2026-01');
    expect(quarterStart('2026-05')).toBe('2026-04');
    expect(quarterStart('2026-09')).toBe('2026-07');
    expect(quarterStart('2026-12')).toBe('2026-10');
    expect(semesterStart('2026-05')).toBe('2026-01');
    expect(semesterStart('2026-11')).toBe('2026-07');
  });
});

describe('adviceQuestAt', () => {
  it('tire la quête du conseil le plus urgent au bilan précédent', () => {
    const data = household();
    const quest = adviceQuestAt(data, toHousehold(data), '2026-03');
    // Fin février : 2 000 € sur les livrets pour 4 000 € visés ; 2 000 € à combler en 6 mois → 350 € ce mois-ci.
    expect(quest).toMatchObject({
      kind: 'emergency',
      personIds: ['p1', 'p2'],
      baseline: 2000,
      target: 350,
    });
  });

  it('se réussit au bilan quand les livrets montent assez', () => {
    const data = household();
    const household_ = toHousehold(data);
    const quest = adviceQuestAt(data, household_, '2026-03');
    if (quest === null) {
      throw new Error('quête attendue');
    }
    // Fin mars : 2 400 € sur les livrets, soit +400 €.
    expect(adviceQuestProgress(quest, data, household_, '2026-03')).toEqual({ value: 400, done: true });
  });

  it('n’existe pas sans bilan précédent ni sans conseil vérifiable', () => {
    const data = household();
    expect(adviceQuestAt(data, toHousehold(data), '2026-01')).toBeNull();
    // Sans dépenses au budget et avec un PEA chacun : aucun conseil qu'un bilan puisse vérifier.
    const calm = household({
      budget: [],
      accounts: [...household().accounts, { id: 'pea2', name: 'PEA', type: 'pea', ownerId: 'p2' }],
    });
    expect(adviceQuestAt(calm, toHousehold(calm), '2026-03')).toBeNull();
  });

  it('propose d’ouvrir un PEA à qui n’en a pas, une fois la précaution en place', () => {
    const data = household({
      budget: [{ id: 'b1', kind: 'expense', label: 'Loyer', amount: 100, owner: 'shared', split: 'equal', firstShare: 0.5 }],
    });
    const quest = adviceQuestAt(data, toHousehold(data), '2026-03');
    expect(quest).toMatchObject({ kind: 'pea', personIds: ['p2'] });
  });
});

describe('bossOf', () => {
  const data = household({
    goals: [trip],
    months: [
      { month: '2025-12', balances: { l2: 500 }, savedAt: '', source: 'import' },
      { month: '2026-01', balances: { l2: 700 }, savedAt: '', source: 'checkin' },
      { month: '2026-02', balances: { l2: 900 }, savedAt: '', source: 'checkin' },
      { month: '2026-03', balances: { l2: 1100 }, savedAt: '', source: 'checkin' },
    ],
  });

  it('prend l’objectif le plus proche et compte les dégâts du trimestre', () => {
    const boss = bossOf(data, toHousehold(data), '2026-01', '2026-03');
    // Dégâts visés : 3 versements de 200 €. Fin mars : +600 € depuis fin décembre.
    expect(boss).toMatchObject({
      baseline: 500,
      value: 1100,
      hp: 1900,
      damageTarget: 600,
      damage: 600,
      defeatedMonth: '2026-03',
    });
  });

  it('n’est pas encore vaincu en cours de trimestre', () => {
    const boss = bossOf(data, toHousehold(data), '2026-01', '2026-02');
    expect(boss).toMatchObject({ value: 900, damage: 400, defeatedMonth: null });
  });

  it('ignore les objectifs sans compte lié ou déjà passés', () => {
    const others = household({
      goals: [
        { ...trip, id: 'g2', accountIds: [] },
        { ...trip, id: 'g3', targetMonth: '2025-06' },
      ],
    });
    expect(bossOf(others, toHousehold(others), '2026-01', '2026-03')).toBeNull();
  });
});

describe('seasonChallenges', () => {
  it('compte les plans tenus et les bilans de la saison', () => {
    const months = [
      played('2026-01', [true, true]),
      played('2026-02', [true, false]),
      played('2026-03', [true, true]),
      played('2026-04', [true, true]),
      played('2026-05', [true, false]),
      played('2026-06', [false, true]),
      played('2026-07', [true, true]),
    ];
    const season = seasonChallenges(months, ['p1', 'p2'], '2026-01');
    expect(season.players).toEqual([
      { personId: 'p1', keptMonths: 5, planDoneMonth: '2026-05', checkins: 6, checkinsDoneMonth: '2026-06' },
      { personId: 'p2', keptMonths: 4, planDoneMonth: null, checkins: 6, checkinsDoneMonth: '2026-06' },
    ]);
  });

  it('compte les bilans de chacun : une partie non validée ne compte que pour l’autre', () => {
    const months = [
      played('2026-01', [false, false]),
      played('2026-02', [false, false], [true, false]),
      played('2026-03', [false, false]),
      played('2026-04', [false, false]),
      played('2026-05', [false, false]),
      played('2026-06', [false, false]),
    ];
    const [first, second] = seasonChallenges(months, ['p1', 'p2'], '2026-01').players;
    expect(first).toMatchObject({ checkins: 6, checkinsDoneMonth: '2026-06' });
    expect(second).toMatchObject({ checkins: 5, checkinsDoneMonth: null });
  });
});

describe('questGains', () => {
  it('ajoute le mois parfait à deux et la quête du conseil réussie', () => {
    const data = household();
    const gains = questGains(data, gameState({ ...data, budget: [] }).months);
    const february = gains.get('2026-02') ?? [];
    expect(february.filter((gain) => gain.reason === 'duo').map((gain) => [gain.personId, gain.xp])).toEqual([
      ['p1', QUEST_XP.duo],
      ['p2', QUEST_XP.duo],
    ]);
    // Mars : +400 € sur les livrets pour 350 € visés.
    const march = gains.get('2026-03') ?? [];
    expect(march.filter((gain) => gain.reason === 'advice').map((gain) => gain.personId)).toEqual(['p1', 'p2']);
  });

  it('donne le boss vaincu à chacun, au mois de la victoire', () => {
    const data = household({
      goals: [trip],
      months: [
        { month: '2025-12', balances: { l2: 500 }, savedAt: '', source: 'import' },
        { month: '2026-01', balances: { l2: 700 }, savedAt: '', source: 'checkin' },
        { month: '2026-02', balances: { l2: 900 }, savedAt: '', source: 'checkin' },
        { month: '2026-03', balances: { l2: 1100 }, savedAt: '', source: 'checkin' },
      ],
    });
    const gains = questGains(data, gameState(data).months);
    expect((gains.get('2026-03') ?? []).filter((gain) => gain.reason === 'boss')).toEqual([
      { personId: 'p1', reason: 'boss', xp: QUEST_XP.boss, title: 'Voyage' },
      { personId: 'p2', reason: 'boss', xp: QUEST_XP.boss, title: 'Voyage' },
    ]);
  });
});

describe('questBoard', () => {
  it('n’a pas de défis de saison pendant le Prologue, et n’en compte pas l’XP', () => {
    const base = household();
    const data = { ...base, settings: { ...base.settings!, gameStart: '2026-03' } };
    const board = questBoard(data, gameState(data), new Date(2026, 3, 15));
    expect(board.seasonQuests).toEqual([]);
    expect(questBoard(base, gameState(base), new Date(2026, 3, 15)).seasonQuests.length).toBeGreaterThan(0);
  });

  it('montre les quêtes du mois en jeu, réussies ou non', () => {
    const data = household();
    // Mi-avril : le mois en jeu est mars, déjà fait.
    const board = questBoard(data, gameState(data), new Date(2026, 3, 15));
    expect(board.month).toBe('2026-03');
    const status = Object.fromEntries(board.monthQuests.map((item) => [item.id, item.status]));
    // Mars : Alex a mis 200 € de côté sur 300 (plan manqué), Sam a tenu son plan.
    expect(status).toMatchObject({
      'checkin-p1': 'done',
      'checkin-p2': 'done',
      'plan-p1': 'missed',
      'plan-p2': 'done',
      duo: 'missed',
      advice: 'done',
      calm: 'done',
    });
    expect(board.monthQuests.find((item) => item.id === 'plan-p1')?.progress).toEqual({
      value: 200,
      target: 300,
      kind: 'euro',
    });
  });

  it('laisse les quêtes ouvertes tant que le bilan n’est pas fait', () => {
    const data = household();
    // Fin avril : le mois en jeu est avril.
    const board = questBoard(data, gameState(data), new Date(2026, 3, 28));
    expect(board.month).toBe('2026-04');
    expect(board.monthQuests.every((item) => item.status === 'open')).toBe(true);
    // Le 28 avril, le bonus « avant le 5 mai » est encore possible.
    expect(board.monthQuests.find((item) => item.id === 'checkin-p1')?.xp).toBe(150);
    expect(
      questBoard(data, gameState(data), new Date(2026, 4, 10)).monthQuests.find((item) => item.id === 'checkin-p1')?.xp,
    ).toBe(100);
    expect(board.boss).toBeNull();
    expect(board.seasonQuests.map((item) => [item.id, item.status, item.progress?.value])).toEqual([
      // Janvier vient de l'Excel : les 6 bilans de la saison ne sont plus possibles.
      ['season-checkins-p1', 'missed', 2],
      // Alex : 1 mois tenu, et seuls avril, mai et juin restent : 5 mois sur 6 ne sont plus possibles.
      ['season-plan-p1', 'missed', 1],
      ['season-checkins-p2', 'missed', 2],
      ['season-plan-p2', 'open', 2],
    ]);
    expect(boardCounts(board)).toEqual({ done: 0, total: 11 });
  });

  it('sépare les parties du bilan : celle qui manque reste à faire pour sa seule titulaire', () => {
    const base = household();
    const months = [
      ...base.months,
      {
        month: '2026-04',
        balances: { l1: 1800, pea: 900, l2: 900 },
        contributions: { pea: 0 },
        savedAt: '2026-05-02T10:00:00Z',
        source: 'checkin' as const,
        done: { p1: '2026-05-02T10:00:00Z' },
      },
    ];
    const data = household({ months });
    const board = questBoard(data, gameState(data), new Date(2026, 4, 3));
    const status = Object.fromEntries(board.monthQuests.map((item) => [item.id, item.status]));
    // Alex a tenu son plan, Sam n'a pas encore validé : son plan et le mois à deux restent à jouer.
    expect(status).toMatchObject({
      'checkin-p1': 'done',
      'checkin-p2': 'open',
      'plan-p1': 'done',
      'plan-p2': 'open',
      duo: 'open',
    });
    // Sam peut encore gagner le bonus « avant le 5 ».
    expect(board.monthQuests.find((item) => item.id === 'checkin-p2')?.xp).toBe(150);
    // L'espace de Sam : ses quêtes et celles du foyer, jamais celles d'Alex seul.
    const ids = boardFor(board, 'p2').monthQuests.map((item) => item.id);
    expect(ids).toContain('checkin-p2');
    expect(ids).toContain('duo');
    expect(ids).not.toContain('checkin-p1');
    expect(ids).not.toContain('plan-p1');
    // Le conseil qui concerne Sam reste à jouer tant que sa partie n'est pas validée.
    const advice = board.monthQuests.find((item) => item.id === 'advice');
    expect(advice).toMatchObject({ adviceKind: 'emergency', personIds: ['p1', 'p2'], status: 'open' });
  });
});
