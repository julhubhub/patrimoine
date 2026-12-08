// Conseils calculés : des règles simples et transparentes, appliquées aux chiffres du foyer
// (dernier bilan, budget, objectifs, profil). Chaque règle renvoie un constat chiffré et un ton ;
// les phrases affichées sont écrites dans src/features/advice/adviceText.ts.
// Décisions : docs/DECISIONS.md (« Étape 5d : les conseils calculés » et « Étape 7 : les objectifs »).
import { budgetLines, budgetSummary, savingsRate, type BudgetSummary } from './budget';
import { monthBreakdown } from './checkin';
import { toHousehold } from './household';
import { addMonths, monthOf, monthsBetween, type MonthKey } from './month';
import { accountRowsAt, isClosedAt, isLocked, latestMonth, liquidityOf, type AccountRow } from './networth';
import { goalProjections, type GoalAccount, type GoalProjection } from './projection';
import {
  DEFAULT_PROFILE,
  type Account,
  type AccountType,
  type AnalysisTone,
  type AppData,
  type Person,
  type Profile,
  type RiskProfile,
} from './types';

/** Seuils des règles, réunis ici pour être testés et expliqués à l'écran. */
export const ADVICE_THRESHOLDS = {
  /** Au-delà de 1,5 fois l'objectif de précaution, l'argent des livrets dépasse le besoin. */
  emergencySurplus: 1.5,
  /** Taux d'épargne prévu en dessous duquel l'épargne est jugée faible (repère courant : 10 à 20 %). */
  lowSavingsRate: 0.1,
  /** L'épargne réelle est jugée conforme à partir de 90 % de l'épargne prévue. */
  onTrack: 0.9,
  /** Nombre de bilans comparés à l'épargne prévue. */
  trendMonths: 3,
  /** Au-delà de 20 % du patrimoine, la part des actions de l'employeur est élevée. */
  employerStock: 0.2,
  /** Part maximale de cryptomonnaies dans le patrimoine, selon le profil. */
  crypto: { prudent: 0.02, balanced: 0.05, dynamic: 0.1, aggressive: 0.15 } as Readonly<Record<RiskProfile, number>>,
  /** Le surplus des livrets est proposé en versements étalés sur ce nombre de mois. */
  spreadMonths: 12,
  /** Un objectif prévu dans moins de 5 ans (60 mois) ne devrait pas dépendre de la bourse. */
  goalShortHorizon: 60,
  /** À partir de 8 ans (96 mois), un objectif placé seulement sans risque peut viser mieux. */
  goalLongHorizon: 96,
} as const;

/** Un compte et son solde au dernier bilan. */
export interface AccountAmount {
  account: Account;
  balance: number;
}

export type EmergencyStatus = 'below' | 'reached' | 'surplus';

/** Épargne de précaution : les livrets disponibles, comparés à l'objectif en mois de dépenses. */
export interface EmergencyFinding {
  topic: 'emergency';
  tone: AnalysisTone;
  status: EmergencyStatus;
  /** Dépenses d'un mois type (budget : communes et personnelles). */
  monthlyExpenses: number;
  /** Objectif en mois de dépenses (profil, dans les Réglages). */
  targetMonths: number;
  target: number;
  /** Total des livrets disponibles. */
  fund: number;
  /** Les livrets comptés, du plus gros au plus petit. */
  accounts: AccountAmount[];
  /** Nombre de mois de dépenses couverts par les livrets. */
  coveredMonths: number;
  /** Ce qui manque (below) ou ce qui dépasse l'objectif (surplus) ; 0 quand l'objectif est atteint sans excès. */
  gap: number;
  /** Surplus seulement : versement mensuel proposé pour le placer petit à petit, arrondi à 10 €. */
  suggestedMonthly: number | null;
}

/** Budget : l'équilibre du mois type et la part des revenus mise de côté. */
export interface BudgetFinding {
  topic: 'budget';
  tone: AnalysisTone;
  status: 'over' | 'low' | 'good';
  income: number;
  expenses: number;
  savings: number;
  remaining: number;
  /** Épargne prévue / revenus. */
  savingsRate: number;
}

/** L'argent réellement mis de côté un mois donné (hors effet des marchés). */
export interface SavedMonth {
  month: MonthKey;
  saved: number;
}

/** Épargne réelle des derniers bilans, comparée à l'épargne prévue au budget. */
export interface SavingsTrendFinding {
  topic: 'savings-trend';
  tone: AnalysisTone;
  status: 'negative' | 'below' | 'on-track';
  /** Du plus ancien au plus récent. */
  months: SavedMonth[];
  average: number;
  planned: number;
}

/** Argent qui dort sur les comptes courants d'une personne. */
export interface CurrentAccountFinding {
  topic: 'current-account';
  tone: AnalysisTone;
  person: Person;
  accounts: AccountAmount[];
  balance: number;
  /** Un mois de revenus et un mois de dépenses de la personne (budget). */
  threshold: number;
  excess: number;
}

/** Une personne qui a un PEA. */
export interface PeaHolder {
  person: Person;
  /** Solde au dernier bilan (0 pour un PEA pas encore renseigné). */
  balance: number;
  /** Versements mensuels prévus. */
  monthly: number;
}

/** PEA : l'enveloppe de référence pour investir en actions sur le long terme, une par personne. */
export interface PeaFinding {
  topic: 'pea';
  tone: AnalysisTone;
  withoutPea: Person[];
  holders: PeaHolder[];
  /** Vrai si l'épargne de précaution est en place ; null si on ne le sait pas (budget sans dépenses). */
  emergencyReady: boolean | null;
  /** Âge le plus élevé possible dans le foyer (année en cours − année de naissance) ; null si une année manque. */
  maxAge: number | null;
  risk: RiskProfile;
}

/** Actions de l'employeur : leur poids dans le patrimoine et leur disponibilité. */
export interface EmployerStockFinding {
  topic: 'employer-stock';
  tone: AnalysisTone;
  status: 'high' | 'ok';
  accounts: AccountAmount[];
  total: number;
  /** Part du patrimoine (total des comptes positifs). */
  share: number;
  /** Partie déjà débloquée. */
  available: number;
  /** Date de déblocage la plus proche (AAAA-MM-JJ) ; null si rien n'est bloqué avec une date. */
  nextUnlock: string | null;
}

/** Cryptomonnaies : leur poids dans le patrimoine, comparé à un repère selon le profil. */
export interface CryptoFinding {
  topic: 'crypto';
  tone: AnalysisTone;
  status: 'high' | 'ok';
  accounts: AccountAmount[];
  total: number;
  share: number;
  limit: number;
  risk: RiskProfile;
}

/** Avancement des objectifs : ceux qui sont en retard ou dont la date est passée. */
export interface GoalsFinding {
  topic: 'goals';
  tone: AnalysisTone;
  /** Objectifs en retard ou à la date passée, du plus proche au plus lointain. */
  behind: GoalProjection[];
  /** Objectifs atteints ou en bonne voie. */
  fine: GoalProjection[];
}

/**
 * Placements d'un objectif mal accordés à sa date :
 * argent encore bloqué à la date (locked), bourse pour un projet proche (market-short),
 * ou seulement des placements sans risque pour un projet lointain (safe-long).
 */
export type GoalHorizonIssue = 'locked' | 'market-short' | 'safe-long';

export interface GoalHorizonFinding {
  topic: 'goal-horizon';
  tone: AnalysisTone;
  issue: GoalHorizonIssue;
  projection: GoalProjection;
  /** Nombre de mois d'ici la date visée, depuis le mois en cours. */
  horizon: number;
  /** Les comptes en cause, du plus gros au plus petit. */
  accounts: GoalAccount[];
}

export type AdviceFinding =
  | EmergencyFinding
  | BudgetFinding
  | SavingsTrendFinding
  | GoalsFinding
  | GoalHorizonFinding
  | CurrentAccountFinding
  | PeaFinding
  | EmployerStockFinding
  | CryptoFinding;

export type AdviceTopic = AdviceFinding['topic'];

/** Une information qui manque pour calculer certains conseils. */
export type MissingInfo =
  | { topic: 'accounts' }
  | { topic: 'checkin' }
  | { topic: 'income' }
  | { topic: 'expenses' }
  | { topic: 'birth-year'; people: Person[] }
  | { topic: 'goals' };

export interface AdviceReport {
  /** Mois du bilan utilisé ; null s'il n'y a encore aucun solde. */
  month: MonthKey | null;
  /** Les constats, du plus urgent au plus rassurant. */
  findings: AdviceFinding[];
  missing: MissingInfo[];
}

const TONE_ORDER: Record<AnalysisTone, number> = { act: 0, watch: 1, good: 2 };

const TOPIC_ORDER: readonly AdviceTopic[] = [
  'emergency',
  'budget',
  'savings-trend',
  'goals',
  'goal-horizon',
  'current-account',
  'pea',
  'employer-stock',
  'crypto',
];

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function amountsOf(rows: readonly AccountRow[]): AccountAmount[] {
  return rows
    .map((row) => ({ account: row.account, balance: row.balance }))
    .sort((a, b) => b.balance - a.balance);
}

function emergencyFinding(
  rows: readonly AccountRow[],
  now: MonthKey,
  monthlyExpenses: number,
  targetMonths: number,
): EmergencyFinding | null {
  if (monthlyExpenses <= 0) {
    return null;
  }
  // Livrets seulement, et seulement s'ils sont « Disponibles » (ni bloqués, ni réglés à la main sur un autre niveau) :
  // retirables tout de suite et sans risque. Les comptes courants servent aux dépenses du mois.
  const accounts = amountsOf(
    rows.filter((row) => row.account.type === 'savings' && liquidityOf(row.account, now) === 'available'),
  );
  const fund = sum(accounts.map((item) => item.balance));
  const target = monthlyExpenses * targetMonths;
  let status: EmergencyStatus = 'reached';
  if (fund < target) {
    status = 'below';
  } else if (fund > target * ADVICE_THRESHOLDS.emergencySurplus) {
    status = 'surplus';
  }
  const gap = status === 'below' ? target - fund : status === 'surplus' ? fund - target : 0;
  return {
    topic: 'emergency',
    tone: status === 'below' ? 'act' : status === 'surplus' ? 'watch' : 'good',
    status,
    monthlyExpenses,
    targetMonths,
    target,
    fund,
    accounts,
    coveredMonths: fund / monthlyExpenses,
    gap,
    suggestedMonthly:
      status === 'surplus' ? Math.max(10, Math.round(gap / ADVICE_THRESHOLDS.spreadMonths / 10) * 10) : null,
  };
}

function budgetFinding(summary: BudgetSummary): BudgetFinding | null {
  const totals = summary.household;
  const rate = savingsRate(totals);
  if (rate === null) {
    return null;
  }
  let status: BudgetFinding['status'] = 'good';
  if (totals.remaining < 0) {
    status = 'over';
  } else if (rate < ADVICE_THRESHOLDS.lowSavingsRate) {
    status = 'low';
  }
  return {
    topic: 'budget',
    tone: status === 'over' ? 'act' : status === 'low' ? 'watch' : 'good',
    status,
    income: totals.income,
    expenses: totals.sharedExpenses + totals.personalExpenses,
    savings: totals.savings,
    remaining: totals.remaining,
    savingsRate: rate,
  };
}

function savingsTrendFinding(data: AppData, latest: MonthKey, planned: number): SavingsTrendFinding | null {
  if (planned <= 0) {
    return null;
  }
  const months: SavedMonth[] = [];
  for (let offset = ADVICE_THRESHOLDS.trendMonths - 1; offset >= 0; offset -= 1) {
    const month = addMonths(latest, -offset);
    // Un mois sans bilan n'est pas compté : ses soldes seraient simplement repris du mois d'avant.
    if (!data.months.some((record) => record.month === month)) {
      continue;
    }
    const { saved } = monthBreakdown(data.accounts, data.months, month);
    if (saved !== null) {
      months.push({ month, saved });
    }
  }
  if (months.length < 2) {
    return null;
  }
  const average = sum(months.map((item) => item.saved)) / months.length;
  let status: SavingsTrendFinding['status'] = 'on-track';
  if (average < 0) {
    status = 'negative';
  } else if (average < planned * ADVICE_THRESHOLDS.onTrack) {
    status = 'below';
  }
  return {
    topic: 'savings-trend',
    tone: status === 'negative' ? 'act' : status === 'below' ? 'watch' : 'good',
    status,
    months,
    average,
    planned,
  };
}

function currentAccountFindings(
  rows: readonly AccountRow[],
  people: readonly Person[],
  summary: BudgetSummary,
): CurrentAccountFinding[] {
  const findings: CurrentAccountFinding[] = [];
  for (const person of people) {
    const budget = summary.people.find((item) => item.personId === person.id);
    // Sans revenu dans le budget, on ne sait pas ce qu'est un solde normal pour cette personne.
    if (budget === undefined || budget.income <= 0) {
      continue;
    }
    const accounts = amountsOf(rows.filter((row) => row.account.type === 'current' && row.account.ownerId === person.id));
    const balance = sum(accounts.map((item) => item.balance));
    // En fin de mois, le salaire du mois suivant est souvent déjà arrivé : on garde un mois de revenus,
    // plus un mois de dépenses d'avance.
    const threshold = budget.income + budget.sharedExpenses + budget.personalExpenses;
    if (balance > threshold) {
      findings.push({
        topic: 'current-account',
        tone: 'watch',
        person,
        accounts,
        balance,
        threshold,
        excess: balance - threshold,
      });
    }
  }
  return findings;
}

function peaFinding(
  data: AppData,
  rows: readonly AccountRow[],
  people: readonly Person[],
  profile: Profile,
  emergency: EmergencyFinding | null,
  today: Date,
): PeaFinding | null {
  if (people.length === 0) {
    return null;
  }
  const now = monthOf(today);
  const balances = new Map(rows.map((row) => [row.account.id, row.balance]));
  const withoutPea: Person[] = [];
  const holders: PeaHolder[] = [];
  for (const person of people) {
    const accounts = data.accounts.filter(
      (account) => account.type === 'pea' && account.ownerId === person.id && !isClosedAt(account, now),
    );
    if (accounts.length === 0) {
      withoutPea.push(person);
      continue;
    }
    holders.push({
      person,
      balance: sum(accounts.map((account) => balances.get(account.id) ?? 0)),
      monthly: sum(accounts.map((account) => account.monthlyContribution ?? 0)),
    });
  }
  const emergencyReady = emergency === null ? null : emergency.status !== 'below';
  let tone: AnalysisTone = 'good';
  if (withoutPea.length > 0) {
    // Ouvrir un PEA devient la priorité une fois l'épargne de précaution en place.
    tone = emergencyReady === true ? 'act' : 'watch';
  }
  const years = people.map((person) => person.birthYear);
  const knownYears = years.filter((year): year is number => year !== undefined);
  return {
    topic: 'pea',
    tone,
    withoutPea,
    holders,
    emergencyReady,
    maxAge: knownYears.length === years.length ? today.getFullYear() - Math.min(...knownYears) : null,
    risk: profile.risk,
  };
}

function employerStockFinding(
  rows: readonly AccountRow[],
  positiveTotal: number,
  now: MonthKey,
): EmployerStockFinding | null {
  const accounts = amountsOf(rows.filter((row) => row.account.employerStock === true && row.balance > 0));
  if (accounts.length === 0 || positiveTotal <= 0) {
    return null;
  }
  const total = sum(accounts.map((item) => item.balance));
  let available = 0;
  let nextUnlock: string | null = null;
  for (const { account, balance } of accounts) {
    if (!isLocked(account, now)) {
      available += balance;
    } else if (account.lockedUntil !== undefined && (nextUnlock === null || account.lockedUntil < nextUnlock)) {
      nextUnlock = account.lockedUntil;
    }
  }
  const share = total / positiveTotal;
  const status = share > ADVICE_THRESHOLDS.employerStock ? 'high' : 'ok';
  return {
    topic: 'employer-stock',
    tone: status === 'high' ? 'watch' : 'good',
    status,
    accounts,
    total,
    share,
    available,
    nextUnlock,
  };
}

function cryptoFinding(rows: readonly AccountRow[], positiveTotal: number, risk: RiskProfile): CryptoFinding | null {
  const accounts = amountsOf(rows.filter((row) => row.account.type === 'crypto' && row.balance > 0));
  if (accounts.length === 0 || positiveTotal <= 0) {
    return null;
  }
  const total = sum(accounts.map((item) => item.balance));
  const share = total / positiveTotal;
  const limit = ADVICE_THRESHOLDS.crypto[risk];
  const status = share > limit ? 'high' : 'ok';
  return { topic: 'crypto', tone: status === 'high' ? 'watch' : 'good', status, accounts, total, share, limit, risk };
}

function goalsFinding(projections: readonly GoalProjection[]): GoalsFinding | null {
  if (projections.length === 0) {
    return null;
  }
  const behind = projections.filter((item) => item.status === 'late' || item.status === 'past');
  const fine = projections.filter((item) => item.status === 'reached' || item.status === 'on-track');
  return { topic: 'goals', tone: behind.length > 0 ? 'watch' : 'good', behind, fine };
}

// Placements dont la valeur suit la bourse : à éviter pour un projet proche.
function isMarketAccount(account: Account): boolean {
  return (
    account.type === 'pea' || account.type === 'stock_account' || account.type === 'crypto' || account.employerStock === true
  );
}

// Placements sans risque. L'assurance-vie et l'épargne salariale peuvent être l'un ou l'autre : non jugées.
const SAFE_TYPES: readonly AccountType[] = ['current', 'savings', 'home_savings'];

function goalHorizonFindings(projections: readonly GoalProjection[], now: MonthKey): GoalHorizonFinding[] {
  const findings: GoalHorizonFinding[] = [];
  for (const projection of projections) {
    const { goal } = projection;
    const horizon = monthsBetween(now, goal.targetMonth);
    const funded = projection.accounts.filter((item) => item.balance > 0);
    if (projection.status === 'past' || horizon < 0 || funded.length === 0) {
      continue;
    }
    // Un seul constat par objectif, le plus important d'abord.
    const locked = funded.filter((item) => isLocked(item.account, goal.targetMonth));
    const market = funded.filter((item) => isMarketAccount(item.account));
    let found: Pick<GoalHorizonFinding, 'issue' | 'accounts'> | null = null;
    if (locked.length > 0) {
      found = { issue: 'locked', accounts: locked };
    } else if (horizon < ADVICE_THRESHOLDS.goalShortHorizon && market.length > 0) {
      found = { issue: 'market-short', accounts: market };
    } else if (
      horizon >= ADVICE_THRESHOLDS.goalLongHorizon &&
      funded.every((item) => SAFE_TYPES.includes(item.account.type))
    ) {
      found = { issue: 'safe-long', accounts: funded };
    }
    if (found !== null) {
      findings.push({ topic: 'goal-horizon', tone: 'watch', projection, horizon, ...found });
    }
  }
  return findings;
}

function missingInfo(data: AppData, people: readonly Person[], summary: BudgetSummary, hasBalances: boolean) {
  const missing: MissingInfo[] = [];
  if (data.accounts.length === 0) {
    missing.push({ topic: 'accounts' });
  } else if (!hasBalances) {
    missing.push({ topic: 'checkin' });
  }
  if (summary.household.income <= 0) {
    missing.push({ topic: 'income' });
  }
  if (summary.household.sharedExpenses + summary.household.personalExpenses <= 0) {
    missing.push({ topic: 'expenses' });
  }
  const withoutYear = people.filter((person) => person.birthYear === undefined);
  if (withoutYear.length > 0) {
    missing.push({ topic: 'birth-year', people: withoutYear });
  }
  if (data.goals.length === 0) {
    missing.push({ topic: 'goals' });
  }
  return missing;
}

/**
 * Tous les conseils calculés pour le foyer, à la date indiquée.
 * Les conseils sur le patrimoine partent du dernier bilan ; ceux sur le budget, du mois type ;
 * ceux sur les objectifs, de leur projection (qui part aussi du dernier bilan).
 * Chaque règle qui manque d'informations est simplement absente, et l'information manquante est listée.
 */
export function adviceReport(data: AppData, today: Date): AdviceReport {
  const people = data.settings?.people ?? [];
  const profile = data.settings?.profile ?? DEFAULT_PROFILE;
  const household = toHousehold(data);
  const month = latestMonth(household);
  const now = monthOf(today);
  const summary = budgetSummary(budgetLines(data, now), people);
  const monthlyExpenses = summary.household.sharedExpenses + summary.household.personalExpenses;
  const findings: AdviceFinding[] = [];

  const budget = budgetFinding(summary);
  if (budget !== null) {
    findings.push(budget);
  }

  // Les objectifs se projettent même sans bilan, à partir de l'argent mis de côté hors comptes.
  const projections = goalProjections(data.goals, household, today);
  const goals = goalsFinding(projections);
  if (goals !== null) {
    findings.push(goals);
  }
  findings.push(...goalHorizonFindings(projections, now));

  if (month !== null) {
    const rows = accountRowsAt(household, month);
    // Les parts se calculent sur les comptes positifs, comme la répartition du tableau de bord.
    const positiveTotal = sum(rows.map((row) => Math.max(row.balance, 0)));
    const emergency = emergencyFinding(rows, now, monthlyExpenses, profile.emergencyMonths);
    const candidates = [
      emergency,
      savingsTrendFinding(data, month, summary.household.savings),
      ...currentAccountFindings(rows, people, summary),
      peaFinding(data, rows, people, profile, emergency, today),
      employerStockFinding(rows, positiveTotal, now),
      cryptoFinding(rows, positiveTotal, profile.risk),
    ];
    for (const finding of candidates) {
      if (finding !== null) {
        findings.push(finding);
      }
    }
  }

  findings.sort(
    (a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone] || TOPIC_ORDER.indexOf(a.topic) - TOPIC_ORDER.indexOf(b.topic),
  );
  return { month, findings, missing: missingInfo(data, people, summary, month !== null) };
}
