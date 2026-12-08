// Le QG : la page d'accueil quand le jeu est actif. Tout se recalcule à partir des données existantes
// (bilans, budget, avis de Claude, conseils) : rien n'est stocké. Décision : docs/DECISIONS.md (« Le QG »).
import { adviceReport } from './advice';
import { defaultCheckinMonth, monthBreakdown } from './checkin';
import { gameState, XP_RULES, type GameState } from './game';
import { toHousehold } from './household';
import { JOURNEY, journeyOf, MILESTONES, projectPath } from './journey';
import { addMonths, monthsBetween, type MonthKey } from './month';
import { netWorthSeries } from './networth';
import { semesterStart } from './quests';
import type { AppData } from './types';

/** Titres des niveaux : des noms épicènes (valables pour chacun), du niveau 1 au niveau 10 et au-delà. */
export const LEVEL_TITLES = [
  'Recrue',
  'Vigie',
  'Sentinelle',
  'Stratège',
  'Architecte',
  'Pilote',
  'Capitaine',
  'Mécène',
  'Visionnaire',
  'Légende',
] as const;

export function titleOf(level: number): string {
  const index = Math.min(Math.max(level, 1), LEVEL_TITLES.length) - 1;
  return LEVEL_TITLES[index] ?? LEVEL_TITLES[0];
}

/** Une case de la saison : un mois. */
export type SeasonCellState = 'kept' | 'done' | 'missed' | 'current' | 'future';

export interface Season {
  /** Saison 1 = le semestre du premier bilan saisi dans l'application. */
  number: number;
  /** Premier mois du semestre (janvier ou juillet). */
  start: MonthKey;
  /** Rang du mois en cours dans la saison (1 à 6). */
  chapter: number;
  cells: { month: MonthKey; state: SeasonCellState }[];
}

/** Le « fantôme » : le patrimoine que vous auriez en suivant exactement votre plan depuis son départ. */
export interface Ghost {
  /** Mois de départ du fantôme (12 mois avant le dernier bilan, ou le premier bilan s'il est plus récent). */
  start: MonthKey;
  /** Ce que vaudrait le patrimoine au dernier bilan en suivant le plan (épargne prévue, 5 %/an). */
  value: number;
  /** Avance (positive) ou retard (négatif) sur le fantôme, en euros. */
  gap: number;
  /** Le même écart en mois d'épargne prévue ; null sans plan d'épargne. */
  monthsAhead: number | null;
}

export type NextAction =
  | { kind: 'checkin'; month: MonthKey; xp: number }
  | { kind: 'quest'; month: MonthKey; title: string; xp: number }
  | { kind: 'advice'; count: number }
  | { kind: 'clear' };

export interface Hq {
  /** Dernier bilan. */
  month: MonthKey;
  total: number;
  /** Les 12 derniers points (au plus) du patrimoine du foyer, pour la petite courbe. */
  spark: number[];
  /** Variation depuis le bilan précédent, séparée entre votre effort et l'effet des marchés ; null si inconnue. */
  change: number | null;
  saved: number | null;
  market: number | null;
  ghost: Ghost | null;
  /** Étape déjà franchie (0 au départ) et prochaine étape vers le cap. */
  camp: { from: number; to: number };
  season: Season;
  /** Nombre de mois d'affilée, jusqu'au dernier bilan, où tout le monde a tenu son plan. */
  combo: number;
  next: NextAction;
  game: GameState;
}

export { semesterStart };

/**
 * La saison en cours : le semestre du mois à faire, numéroté depuis le premier bilan saisi dans l'application.
 * Avec `personId`, les cases racontent la saison de cette personne (sa partie du bilan, son plan) ;
 * sans, celle du foyer.
 */
export function seasonOf(data: AppData, game: GameState, current: MonthKey, personId?: string): Season {
  const firstPlayed = [...data.months]
    .filter((record) => record.source !== 'import')
    .map((record) => record.month)
    .sort()[0];
  const start = semesterStart(current);
  const number = firstPlayed === undefined ? 1 : Math.max(1, monthsBetween(semesterStart(firstPlayed), start) / 6 + 1);
  const recorded = new Set(data.months.map((record) => record.month));
  const cells = Array.from({ length: 6 }, (_, index) => {
    const month = addMonths(start, index);
    const played = game.months.find((item) => item.month === month);
    const player = personId === undefined ? undefined : played?.players.find((item) => item.personId === personId);
    const kept = personId === undefined ? played?.allKept === true : player?.kept === true;
    const done = personId === undefined ? recorded.has(month) : player?.done === true || played?.source === 'import';
    let state: SeasonCellState;
    if (kept) {
      state = 'kept';
    } else if (done) {
      state = 'done';
    } else if (month === current) {
      state = 'current';
    } else {
      state = month < current ? 'missed' : 'future';
    }
    return { month, state };
  });
  return { number, start, chapter: monthsBetween(start, current) + 1, cells };
}

/** Mois d'affilée, en remontant depuis le dernier mois joué, où tout le monde a tenu son plan. */
export function comboOf(game: GameState): number {
  let count = 0;
  let expected: MonthKey | null = null;
  for (const item of [...game.months].reverse()) {
    if (!item.allKept || (expected !== null && item.month !== expected)) {
      break;
    }
    count += 1;
    expected = addMonths(item.month, -1);
  }
  return count;
}

/** Le fantôme du plan, ou null s'il n'y a qu'un seul bilan (il part avec vous). */
export function ghostOf(
  series: readonly { month: MonthKey; total: number }[],
  month: MonthKey,
  plannedMonthly: number,
): Ghost | null {
  const latest = series.find((point) => point.month === month);
  const startPoint = series.find((point) => point.month >= addMonths(month, -12));
  if (latest === undefined || startPoint === undefined || startPoint.month === month) {
    return null;
  }
  const months = monthsBetween(startPoint.month, month);
  const value = projectPath(startPoint.total, plannedMonthly, months).at(-1) ?? startPoint.total;
  const gap = latest.total - value;
  return {
    start: startPoint.month,
    value,
    gap,
    // « + 0 » évite un « -0 » quand l'écart arrondi est nul.
    monthsAhead: plannedMonthly > 0 ? Math.round(gap / plannedMonthly) + 0 : null,
  };
}

/** L'étape franchie et la suivante, autour d'un total. */
export function campOf(total: number): { from: number; to: number } {
  const from = [...MILESTONES].reverse().find((amount) => amount <= total) ?? 0;
  const to = MILESTONES.find((amount) => amount > total) ?? JOURNEY.target;
  return { from, to };
}

/** Vrai si un bilan de `month` enregistré aujourd'hui serait encore « fait tôt ». */
function canStillBeEarly(month: MonthKey, today: Date): boolean {
  const [year = 0, monthNumber = 1] = addMonths(month, 1).split('-').map(Number);
  return today.getTime() < new Date(year, monthNumber - 1, XP_RULES.earlyDay + 1).getTime();
}

/** La prochaine action, la plus utile d'abord : le bilan à faire, une priorité de Claude sans réponse, un conseil. */
export function nextActionOf(data: AppData, game: GameState, today: Date): NextAction {
  const due = defaultCheckinMonth(today);
  if (data.accounts.length > 0 && !data.months.some((record) => record.month === due)) {
    const hasPlan = game.players.some((player) => player.plan > 0);
    const xp =
      XP_RULES.checkin + (canStillBeEarly(due, today) ? XP_RULES.early : 0) + (hasPlan ? XP_RULES.savingsPerPlan : 0);
    return { kind: 'checkin', month: due, xp };
  }
  const analysis = [...data.analyses].sort((a, b) => (a.month < b.month ? 1 : -1))[0];
  if (analysis !== undefined && data.months.some((record) => record.month === analysis.month)) {
    const index = analysis.result.actions.findIndex((_, position) => (analysis.responses?.[position] ?? null) === null);
    const action = analysis.result.actions[index];
    if (action !== undefined) {
      return { kind: 'quest', month: analysis.month, title: action.title, xp: XP_RULES.quest };
    }
  }
  const count = adviceReport(data, today).findings.filter((finding) => finding.tone === 'act').length;
  return count > 0 ? { kind: 'advice', count } : { kind: 'clear' };
}

/** Le QG, ou null tant qu'il n'y a aucun bilan. */
export function hqOf(data: AppData, today: Date): Hq | null {
  const journey = journeyOf(data);
  if (journey === null) {
    return null;
  }
  const game = gameState(data);
  const series = netWorthSeries(toHousehold(data));
  const breakdown = monthBreakdown(data.accounts, data.months, journey.month);
  return {
    month: journey.month,
    total: journey.total,
    spark: series.slice(-12).map((point) => point.total),
    change: breakdown.change,
    saved: breakdown.saved,
    market: breakdown.market,
    ghost: ghostOf(series, journey.month, journey.plannedMonthly),
    camp: campOf(journey.total),
    season: seasonOf(data, game, defaultCheckinMonth(today)),
    combo: comboOf(game),
    next: nextActionOf(data, game, today),
    game,
  };
}
