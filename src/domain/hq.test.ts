import { describe, expect, it } from 'vitest';
import { gameState, type GameMonth, type GameState } from './game';
import { campOf, comboOf, hqOf, nextActionOf, seasonOf, semesterStart, titleOf } from './hq';
import type { AppData } from './types';

// Foyer fictif : Alex (livret avec 300 €/mois prévus + PEA) et Sam (livret avec 200 €/mois prévus).
// Février : chacun tient son plan. Mars : Alex met 200 € de côté (67 % de son plan), le PEA perd 100 €.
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

function played(month: string, allKept: boolean): GameMonth {
  return { month, source: 'checkin', players: [], gains: [], allKept };
}

function stateOf(months: GameMonth[]): GameState {
  return { months, players: [] };
}

describe('titleOf', () => {
  it('donne un titre par niveau, et « Légende » au-delà du niveau 10', () => {
    expect(titleOf(1)).toBe('Recrue');
    expect(titleOf(4)).toBe('Stratège');
    expect(titleOf(10)).toBe('Légende');
    expect(titleOf(15)).toBe('Légende');
    expect(titleOf(0)).toBe('Recrue');
  });
});

describe('semesterStart', () => {
  it('ramène un mois au début de son semestre', () => {
    expect(semesterStart('2026-03')).toBe('2026-01');
    expect(semesterStart('2026-06')).toBe('2026-01');
    expect(semesterStart('2026-07')).toBe('2026-07');
    expect(semesterStart('2026-12')).toBe('2026-07');
  });
});

describe('campOf', () => {
  it('encadre le total par l’étape franchie et la suivante', () => {
    expect(campOf(58_000)).toEqual({ from: 50_000, to: 100_000 });
    expect(campOf(5_000)).toEqual({ from: 0, to: 10_000 });
    expect(campOf(100_000)).toEqual({ from: 100_000, to: 250_000 });
    expect(campOf(3_000_000)).toEqual({ from: 2_000_000, to: 2_000_000 });
  });
});

describe('comboOf', () => {
  it('compte les mois d’affilée où tout le monde a tenu son plan, depuis le dernier', () => {
    expect(comboOf(stateOf([played('2026-01', true), played('2026-02', true), played('2026-03', true)]))).toBe(3);
    expect(comboOf(stateOf([played('2026-01', true), played('2026-02', false), played('2026-03', true)]))).toBe(1);
    expect(comboOf(stateOf([played('2026-01', true), played('2026-02', true), played('2026-03', false)]))).toBe(0);
  });

  it('s’arrête à un mois sans bilan', () => {
    expect(comboOf(stateOf([played('2026-01', true), played('2026-03', true)]))).toBe(1);
    expect(comboOf(stateOf([]))).toBe(0);
  });
});

describe('seasonOf', () => {
  it('ouvre un Prologue quand le jeu démarre en cours de semestre, puis la Saison 1', () => {
    const base = household();
    const data = { ...base, settings: { ...base.settings!, gameStart: '2026-11' } };
    const prologue = seasonOf(data, gameState(data), '2026-11');
    expect(prologue).toMatchObject({ number: 0, start: '2026-11', end: '2026-12', chapter: 1 });
    expect(prologue.cells.map((cell) => cell.state)).toEqual(['current', 'future']);
    const first = seasonOf(data, gameState(data), '2027-02');
    expect(first).toMatchObject({ number: 1, start: '2027-01', end: '2027-06', chapter: 2 });
    expect(seasonOf(data, gameState(data), '2027-08').number).toBe(2);
  });

  it('commence directement par la Saison 1 quand le jeu démarre en janvier', () => {
    const base = household();
    const data = { ...base, settings: { ...base.settings!, gameStart: '2026-01' } };
    expect(seasonOf(data, gameState(data), '2026-04')).toMatchObject({ number: 1, start: '2026-01', chapter: 4 });
  });

  it('découpe le semestre en six mois et situe le mois à faire', () => {
    const data = household();
    const season = seasonOf(data, gameState(data), '2026-04');
    expect(season.number).toBe(1);
    expect(season.start).toBe('2026-01');
    expect(season.chapter).toBe(4);
    expect(season.cells.map((cell) => cell.state)).toEqual(['done', 'kept', 'done', 'current', 'future', 'future']);
  });

  it('numérote les saisons depuis le premier bilan saisi et marque les mois oubliés', () => {
    const data = household();
    const season = seasonOf(data, gameState(data), '2026-09');
    expect(season.number).toBe(2);
    expect(season.cells.map((cell) => cell.state)).toEqual(['missed', 'missed', 'current', 'future', 'future', 'future']);
  });

  it('raconte la saison de chacun : une partie du bilan non validée est un mois manqué pour elle seule', () => {
    const base = household();
    const data = household({
      months: base.months.map((record) =>
        record.month === '2026-03' ? { ...record, done: { p1: '2026-04-02T10:00:00Z' } } : record,
      ),
    });
    const game = gameState(data);
    const states = (personId: string) => seasonOf(data, game, '2026-04', personId).cells.map((cell) => cell.state);
    expect(states('p1')).toEqual(['done', 'kept', 'done', 'current', 'future', 'future']);
    expect(states('p2')).toEqual(['done', 'kept', 'missed', 'current', 'future', 'future']);
  });
});

describe('nextActionOf', () => {
  it('propose d’abord le bilan à faire, avec l’XP qu’il peut rapporter', () => {
    const data = household();
    const state = gameState(data);
    // Fin avril : bilan d'avril, encore « tôt » ; bilan fait 100 + tôt 50 + plan tenu 200.
    expect(nextActionOf(data, state, new Date(2026, 3, 28))).toEqual({ kind: 'checkin', month: '2026-04', xp: 350 });
    expect(nextActionOf(data, state, new Date(2026, 4, 5))).toEqual({ kind: 'checkin', month: '2026-04', xp: 350 });
    expect(nextActionOf(data, state, new Date(2026, 4, 6))).toEqual({ kind: 'checkin', month: '2026-04', xp: 300 });
  });

  it('propose ensuite la première priorité de Claude sans réponse', () => {
    const data = household();
    // Mi-avril : le bilan à faire est celui de mars, déjà fait.
    expect(nextActionOf(data, gameState(data), new Date(2026, 3, 15))).toEqual({
      kind: 'quest',
      month: '2026-03',
      title: 'Alléger',
      xp: 200,
    });
  });

  it('passe aux conseils quand toutes les priorités ont une réponse', () => {
    const base = household();
    const [analysis] = base.analyses;
    if (analysis === undefined) {
      throw new Error('avis manquant');
    }
    const data = household({ analyses: [{ ...analysis, responses: ['done', 'later'] }] });
    const next = nextActionOf(data, gameState(data), new Date(2026, 3, 15));
    expect(['advice', 'clear']).toContain(next.kind);
  });
});

describe('hqOf', () => {
  it('rassemble le QG à partir du dernier bilan', () => {
    const hq = hqOf(household(), new Date(2026, 3, 15));
    expect(hq?.month).toBe('2026-03');
    expect(hq?.total).toBe(3300);
    expect(hq?.spark).toEqual([2500, 3000, 3300]);
    // Mars : +300 € au total, dont 400 € mis de côté et −100 € dus au PEA.
    expect(hq?.change).toBe(300);
    expect(hq?.saved).toBe(400);
    expect(hq?.market).toBe(-100);
    expect(hq?.camp).toEqual({ from: 0, to: 10_000 });
    expect(hq?.combo).toBe(0);
  });

  it('n’existe pas sans bilan', () => {
    expect(hqOf(household({ months: [] }), new Date(2026, 3, 15))).toBeNull();
  });
});
