// Projection des objectifs d'épargne : où en est chaque objectif, où il en sera à la date visée
// au rythme prévu, et ce qu'il faudrait verser chaque mois pour tenir la date.
// Le rendement est l'hypothèse saisie avec l'objectif : aucun taux de marché n'est écrit ici.
// Décisions : docs/DECISIONS.md (« Étape 7 : les objectifs »).
import { addMonths, monthOf, monthsBetween, type MonthKey } from './month';
import { accountRowsAt, latestMonth } from './networth';
import type { Account, Goal, Household } from './types';

/** Au-delà de 50 ans, un objectif est jugé hors d'atteinte au rythme prévu, et la courbe s'arrête là. */
export const PROJECTION_LIMIT_MONTHS = 600;

// Un demi-centime : une erreur d'arrondi du calcul ne fait pas passer un objectif « en retard ».
const TOLERANCE = 0.005;

/** Atteint, en bonne voie, en retard, ou date passée sans que le montant soit réuni. */
export type GoalStatus = 'reached' | 'on-track' | 'late' | 'past';

/** Un compte lié à un objectif et son solde au mois de départ. */
export interface GoalAccount {
  account: Account;
  balance: number;
}

/** Un point de la courbe : le montant prévu à la fin d'un mois. */
export interface ProjectionPoint {
  month: MonthKey;
  value: number;
}

/** Où en est un objectif, et où il en sera à la date visée au rythme prévu. */
export interface GoalProjection {
  goal: Goal;
  /** Mois de départ : celui du dernier bilan, ou le mois dernier s'il n'y a encore aucun bilan. */
  from: MonthKey;
  /** Comptes liés comptés (ni clôturés, ni sans solde), du plus gros au plus petit. */
  accounts: GoalAccount[];
  /** Montant déjà réuni : soldes des comptes liés et argent mis de côté ailleurs. */
  current: number;
  /** Part du montant visé déjà réunie, entre 0 et 1. */
  progress: number;
  /** Nombre de versements d'ici la fin du mois visé (0 si ce mois est déjà passé). */
  months: number;
  /** Montant prévu à la fin du mois visé, au rythme prévu. */
  projected: number;
  /** Dont l'argent versé (déjà réuni et versements à venir), sans le rendement supposé. */
  paidIn: number;
  status: GoalStatus;
  /** En retard seulement : versement mensuel qui permettrait de tenir la date, arrondi à l'euro supérieur. */
  requiredMonthly: number | null;
  /** Premier mois où le montant visé est atteint au rythme prévu (le mois de départ s'il l'est déjà) ; null au-delà de 50 ans. */
  reachMonth: MonthKey | null;
  /** La courbe, du mois de départ au mois visé (50 ans au plus). */
  series: ProjectionPoint[];
}

/** Vue d'ensemble des objectifs. */
export interface GoalsOverview {
  counts: Record<GoalStatus, number>;
  /** Versements prévus chaque mois pour les objectifs dont la date n'est pas passée. */
  plannedMonthly: number;
}

/** Mois de départ des projections : le dernier bilan, sinon le mois dernier (le mois en cours n'est pas fini). */
export function projectionStart(household: Household, today: Date): MonthKey {
  return latestMonth(household) ?? addMonths(monthOf(today), -1);
}

/** Taux mensuel équivalent à un rendement annuel (4 % par an : environ 0,327 % par mois). */
export function monthlyRate(annualRate: number): number {
  return (1 + annualRate) ** (1 / 12) - 1;
}

// Un mois de plus : le rendement du mois, puis le versement de fin de mois.
function nextValue(value: number, rate: number, monthly: number): number {
  return value * (1 + rate) + monthly;
}

// Versement constant qui mène de « current » à « target » en « months » mois : formule d'une suite de
// versements placés au taux mensuel « rate » (simple division quand le taux est nul).
function requiredMonthlyFor(current: number, target: number, months: number, rate: number): number {
  const growth = (1 + rate) ** months;
  const exact =
    Math.abs(rate) < 1e-12 ? (target - current) / months : ((target - current * growth) * rate) / (growth - 1);
  return Math.max(0, Math.ceil(exact - TOLERANCE));
}

function reachMonthFor(goal: Goal, current: number, rate: number, from: MonthKey): MonthKey | null {
  let value = current;
  for (let count = 0; count <= PROJECTION_LIMIT_MONTHS; count += 1) {
    if (count > 0) {
      value = nextValue(value, rate, goal.monthly);
    }
    if (value >= goal.target - TOLERANCE) {
      return addMonths(from, count);
    }
  }
  return null;
}

interface ProjectionContext {
  from: MonthKey;
  /** Mois en cours : une date visée avant lui est passée. */
  now: MonthKey;
  balances: ReadonlyMap<string, GoalAccount>;
}

function contextFor(household: Household, today: Date): ProjectionContext {
  const from = projectionStart(household, today);
  // Mêmes soldes que le tableau de bord : dernier relevé connu, comptes clôturés exclus.
  const rows = accountRowsAt(household, from);
  return {
    from,
    now: monthOf(today),
    balances: new Map(rows.map((row) => [row.account.id, { account: row.account, balance: row.balance }])),
  };
}

function project(goal: Goal, { from, now, balances }: ProjectionContext): GoalProjection {
  const accounts = [...new Set(goal.accountIds)]
    .map((id) => balances.get(id))
    .filter((item): item is GoalAccount => item !== undefined)
    .sort((a, b) => b.balance - a.balance);
  const current = accounts.reduce((total, item) => total + item.balance, goal.startAmount);
  const rate = monthlyRate(goal.annualRate);
  const months = Math.max(0, monthsBetween(from, goal.targetMonth));
  const series: ProjectionPoint[] = [{ month: from, value: current }];
  let projected = current;
  for (let count = 1; count <= months; count += 1) {
    projected = nextValue(projected, rate, goal.monthly);
    if (count <= PROJECTION_LIMIT_MONTHS) {
      series.push({ month: addMonths(from, count), value: projected });
    }
  }
  let status: GoalStatus = 'late';
  if (current >= goal.target - TOLERANCE) {
    status = 'reached';
  } else if (months === 0 || goal.targetMonth < now) {
    status = 'past';
  } else if (projected >= goal.target - TOLERANCE) {
    status = 'on-track';
  }
  return {
    goal,
    from,
    accounts,
    current,
    progress: Math.min(Math.max(current / goal.target, 0), 1),
    months,
    projected,
    paidIn: current + goal.monthly * months,
    status,
    requiredMonthly: status === 'late' ? requiredMonthlyFor(current, goal.target, months, rate) : null,
    reachMonth: reachMonthFor(goal, current, rate, from),
    series,
  };
}

/** La projection d'un objectif (enregistré ou en cours de saisie), à partir du dernier bilan. */
export function projectGoal(goal: Goal, household: Household, today: Date): GoalProjection {
  return project(goal, contextFor(household, today));
}

/** La projection de chaque objectif, du plus proche au plus lointain. */
export function goalProjections(goals: readonly Goal[], household: Household, today: Date): GoalProjection[] {
  const context = contextFor(household, today);
  return goals
    .map((goal) => project(goal, context))
    .sort(
      (a, b) =>
        monthsBetween(b.goal.targetMonth, a.goal.targetMonth) || a.goal.name.localeCompare(b.goal.name, 'fr'),
    );
}

/** Le nombre d'objectifs dans chaque état, et ce qui leur est versé chaque mois. */
export function goalsOverview(projections: readonly GoalProjection[]): GoalsOverview {
  const counts: Record<GoalStatus, number> = { reached: 0, 'on-track': 0, late: 0, past: 0 };
  let plannedMonthly = 0;
  for (const projection of projections) {
    counts[projection.status] += 1;
    // Un objectif dont la date est passée ne reçoit plus rien.
    if (projection.status !== 'past') {
      plannedMonthly += projection.goal.monthly;
    }
  }
  return { counts, plannedMonthly };
}

/** Les lignes du tableau « Voir les chiffres » : chaque mois sur un an au plus, sinon chaque année et le mois visé. */
export function tablePoints(series: readonly ProjectionPoint[]): ProjectionPoint[] {
  if (series.length <= 13) {
    return [...series];
  }
  return series.filter((_, index) => index % 12 === 0 || index === series.length - 1);
}
