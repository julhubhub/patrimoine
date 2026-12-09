// Modèle de données : personnes, comptes, bilans mensuels, budget, objectifs et analyses.
// Décisions et raisons : docs/DECISIONS.md (« Modèle de données du patrimoine » et « Données dans la base de la page »).
import type { AvatarLook } from './avatar';
import type { MonthKey } from './month';
import type { MonthNote } from './notes';
import type { Wardrobe } from './shop';

/** Une personne du foyer. Son nom est une donnée : jamais écrit en dur dans le code. */
export interface Person {
  id: string;
  name: string;
  /** Année de naissance, pour adapter les conseils (facultative). */
  birthYear?: number;
  /**
   * Compte claude.ai de la personne : le jeton anonyme et stable donné par la page (jamais un nom ni un e-mail).
   * Sert seulement à ouvrir directement son espace au QG.
   */
  userId?: string;
  /** Son avatar ; absent tant qu'il n'est pas créé (une pastille avec l'initiale le remplace). */
  avatar?: AvatarLook;
}

/** Les familles de comptes. */
export const ACCOUNT_TYPES = [
  'current',
  'savings',
  'home_savings',
  'employee_savings',
  'life_insurance',
  'pea',
  'stock_account',
  'retirement',
  'crypto',
  'other',
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** Nom affiché pour chaque famille de comptes (titres de groupes, au pluriel). */
export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  current: 'Comptes courants',
  savings: 'Livrets',
  home_savings: 'Épargne logement',
  employee_savings: 'Épargne salariale',
  life_insurance: 'Assurance-vie',
  pea: 'PEA',
  stock_account: 'Comptes-titres',
  retirement: 'Épargne retraite',
  crypto: 'Cryptomonnaies',
  other: 'Autres',
};

/** Nom d'un compte de chaque famille (au singulier), pour les listes de choix. */
export const ACCOUNT_TYPE_NAMES: Record<AccountType, string> = {
  current: 'Compte courant',
  savings: 'Livret (A, LDDS, jeune…)',
  home_savings: 'Épargne logement (PEL, CEL)',
  employee_savings: 'Épargne salariale (PEE, actions de l’employeur)',
  life_insurance: 'Assurance-vie',
  pea: 'PEA',
  stock_account: 'Compte-titres',
  retirement: 'Épargne retraite (PER)',
  crypto: 'Cryptomonnaies',
  other: 'Autre (caution, prêt à un proche…)',
};

/** Disponibilité de l'argent d'un compte, du plus facile au plus difficile à récupérer. */
export const LIQUIDITY_LEVELS = ['available', 'mobilizable', 'locked'] as const;

export type Liquidity = (typeof LIQUIDITY_LEVELS)[number];

export const LIQUIDITY_LABELS: Record<Liquidity, string> = {
  available: 'Disponible',
  mobilizable: 'Mobilisable',
  locked: 'Bloqué',
};

/** Ce que veut dire chaque niveau, en une phrase. */
export const LIQUIDITY_HINTS: Record<Liquidity, string> = {
  available: 'Retirable tout de suite, sans perte (comptes courants, livrets).',
  mobilizable:
    'Retirable, mais avec un délai, une pénalité ou une valeur qui varie (assurance-vie, PEL, PEA, comptes-titres, cryptomonnaies).',
  locked: 'Indisponible avant une date ou un événement (épargne salariale, retraite, caution).',
};

/** Niveau de chaque type de compte quand rien d'autre n'est indiqué (modifiable compte par compte). */
export const DEFAULT_LIQUIDITY: Record<AccountType, Liquidity> = {
  current: 'available',
  savings: 'available',
  home_savings: 'mobilizable',
  employee_savings: 'locked',
  life_insurance: 'mobilizable',
  pea: 'mobilizable',
  stock_account: 'mobilizable',
  retirement: 'locked',
  crypto: 'mobilizable',
  other: 'locked',
};

/**
 * Placements dont la valeur bouge avec les marchés ou les intérêts crédités :
 * le bilan demande ce qui y a été versé, pour séparer l'épargne de l'effet des marchés.
 */
export const INVESTED_TYPES: readonly AccountType[] = [
  'employee_savings',
  'life_insurance',
  'pea',
  'stock_account',
  'retirement',
  'crypto',
];

/** Vrai si l'on suit les versements de ce type de compte. */
export function isInvestedType(type: AccountType): boolean {
  return INVESTED_TYPES.includes(type);
}

/** Un compte ou un placement. Il appartient à une seule personne (pas de compte commun). */
export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** Identifiant de la personne titulaire (Person.id). */
  ownerId: string;
  /** Banque, assureur ou courtier (facultatif). */
  institution?: string;
  /** Date (AAAA-MM-JJ) à partir de laquelle l'argent est débloqué. Avant cette date, le compte est bloqué. */
  lockedUntil?: string;
  /** Disponibilité choisie à la main ; absente : celle du type de compte (DEFAULT_LIQUIDITY). */
  liquidity?: Liquidity;
  /** Premier mois où le compte n'existe plus (clôturé) : il ne compte plus à partir de ce mois. */
  closedFrom?: MonthKey;
  /** Versement mensuel prévu, en euros : pré-remplit le bilan du mois. */
  monthlyContribution?: number;
  /** Vrai si le compte contient surtout des actions de l'employeur (Shareplan…). */
  employerStock?: boolean;
}

/** Le solde d'un compte à la fin d'un mois, saisi lors du bilan mensuel. */
export interface Snapshot {
  accountId: string;
  month: MonthKey;
  /** Solde en euros à la fin du mois. */
  balance: number;
}

/** Les données du patrimoine utilisées par les calculs. */
export interface Household {
  people: Person[];
  accounts: Account[];
  snapshots: Snapshot[];
}

/** Le bilan d'un mois : le solde de chaque compte et, pour les placements, ce qui y a été versé. */
export interface MonthRecord {
  month: MonthKey;
  /** Solde de fin de mois, par identifiant de compte. Un compte absent n'a pas été mis à jour. */
  balances: Record<string, number>;
  /** Versements du mois, par compte ; absent quand ils ne sont pas connus (historique importé). */
  contributions?: Record<string, number>;
  /** Date et heure de l'enregistrement (format ISO). */
  savedAt: string;
  /** Saisi dans le bilan, ou repris de l'Excel. */
  source: 'checkin' | 'import';
  /**
   * Qui a validé sa partie du bilan, et quand (format ISO), par identifiant de personne.
   * Absent sur les bilans enregistrés avant le 2026-12-08 : ils comptent comme faits par tout le monde.
   */
  done?: Record<string, string>;
}

/** Attitude face au risque, déclarée par le foyer. */
export const RISK_PROFILES = ['prudent', 'balanced', 'dynamic', 'aggressive'] as const;

export type RiskProfile = (typeof RISK_PROFILES)[number];

export const RISK_LABELS: Record<RiskProfile, string> = {
  prudent: 'Prudent',
  balanced: 'Équilibré',
  dynamic: 'Dynamique',
  aggressive: 'Offensif',
};

/** Réaction déclarée si la bourse perdait 30 % en six mois. */
export const DRAWDOWN_REACTIONS = ['sell', 'hold', 'buy'] as const;

export type DrawdownReaction = (typeof DRAWDOWN_REACTIONS)[number];

export const DRAWDOWN_LABELS: Record<DrawdownReaction, string> = {
  sell: 'Vendre pour limiter la casse',
  hold: 'Attendre sans rien toucher',
  buy: 'En profiter pour acheter',
};

/** Place souhaitée pour les cryptomonnaies. */
export const CRYPTO_STANCES = ['none', 'small', 'conviction'] as const;

export type CryptoStance = (typeof CRYPTO_STANCES)[number];

export const CRYPTO_STANCE_LABELS: Record<CryptoStance, string> = {
  none: 'Pas du tout',
  small: 'Une petite part pour essayer',
  conviction: 'Une vraie conviction',
};

/** Horizons de placement proposés, en années. */
export const HORIZON_CHOICES = [3, 5, 10, 15, 20, 30] as const;

/** Ce que les conseils doivent savoir du foyer. */
export interface Profile {
  risk: RiskProfile;
  /** Objectif d'épargne de précaution, en mois de dépenses. */
  emergencyMonths: number;
  /** Situation et projets en quelques mots (transmis à l'analyse de Claude). */
  notes: string;
  /** Dans combien d'années la plus grosse partie de l'épargne investie servira (facultatif). */
  horizonYears?: number;
  /** Réaction si la bourse perdait 30 % en six mois (facultatif). */
  drawdown?: DrawdownReaction;
  /** Place souhaitée pour les cryptomonnaies (facultatif). */
  crypto?: CryptoStance;
}

export const DEFAULT_PROFILE: Profile = { risk: 'balanced', emergencyMonths: 4, notes: '' };

/** Réglages du foyer : les personnes et leur profil. */
export interface HouseholdSettings {
  people: Person[];
  profile: Profile;
  /** Premier mois qui compte pour le jeu (XP, quêtes, saisons) ; absent = tout l'historique compte. */
  gameStart?: MonthKey;
  /** Caps de l'année choisis à la main : année (« 2027 ») → identifiant de personne → euros. */
  yearCaps?: Record<string, Record<string, number>>;
}

/** Nature d'une ligne de budget. */
export type BudgetKind = 'income' | 'expense' | 'saving';

/** Titulaire d'une ligne commune du budget. */
export const SHARED = 'shared';

/**
 * Partage d'une ligne commune : au prorata des revenus, moitié-moitié,
 * ou selon une part choisie pour la première personne.
 */
export type SplitRule = 'income' | 'equal' | 'custom';

/** Une ligne du budget mensuel. */
export interface BudgetLine {
  id: string;
  kind: BudgetKind;
  label: string;
  /** Montant par mois, en euros. */
  amount: number;
  /** Identifiant de la personne, ou SHARED pour une ligne commune. */
  owner: string;
  /** Règle de partage (lignes communes uniquement). */
  split: SplitRule;
  /** Part de la première personne, entre 0 et 1, pour la règle « custom ». */
  firstShare: number;
}

/** Un objectif d'épargne. */
export interface Goal {
  id: string;
  name: string;
  /** Montant visé, en euros. */
  target: number;
  /** Mois visé (AAAA-MM). */
  targetMonth: MonthKey;
  /** Comptes dont le solde compte pour l'objectif. */
  accountIds: string[];
  /** Montant déjà mis de côté hors comptes liés, en euros. */
  startAmount: number;
  /** Versement prévu chaque mois, en euros. */
  monthly: number;
  /** Rendement annuel supposé (0,03 = 3 %), une hypothèse, jamais une promesse. */
  annualRate: number;
}

/** Ton d'un point de l'analyse. */
export type AnalysisTone = 'good' | 'watch' | 'act';

/** Verdict sur un placement. */
export type Verdict = 'keep' | 'strengthen' | 'watch' | 'reduce';

export const VERDICT_LABELS: Record<Verdict, string> = {
  keep: 'À garder',
  strengthen: 'À renforcer',
  watch: 'À surveiller',
  reduce: 'À alléger',
};

/** Degré de certitude de Claude sur une priorité. */
export const CERTAINTIES = ['high', 'medium', 'low'] as const;

export type Certainty = (typeof CERTAINTIES)[number];

export const CERTAINTY_LABELS: Record<Certainty, string> = {
  high: 'Très sûr',
  medium: 'Assez sûr',
  low: 'À discuter',
};

/** Une priorité proposée par Claude. */
export interface AnalysisAction {
  title: string;
  detail: string;
  /** Absent dans les avis enregistrés avant le 2026-12-08. */
  certainty?: Certainty;
  /** Le risque principal, ou ce qui ferait changer Claude d'avis. */
  caveat?: string;
}

/** Ce que Claude répond, une fois vérifié. */
export interface AnalysisResult {
  /** Sa conviction principale du mois, à la première personne (absente des avis plus anciens). */
  conviction?: string;
  summary: string;
  points: { title: string; detail: string; tone: AnalysisTone }[];
  verdicts: { accountId: string; verdict: Verdict; reason: string }[];
  actions: AnalysisAction[];
}

/** Ce que le foyer a fait d'une priorité de Claude. */
export const ACTION_RESPONSES = ['done', 'later', 'declined'] as const;

export type ActionResponse = (typeof ACTION_RESPONSES)[number];

export const ACTION_RESPONSE_LABELS: Record<ActionResponse, string> = {
  done: 'Fait',
  later: 'Plus tard',
  declined: 'Pas pour nous',
};

/** Une analyse de Claude, enregistrée pour que les deux puissent la relire. */
export interface AnalysisRecord {
  month: MonthKey;
  createdAt: string;
  result: AnalysisResult;
  /** Réponse à chaque priorité, dans l'ordre de result.actions (null : pas encore de réponse). */
  responses?: (ActionResponse | null)[];
}

/** Tout ce que l'application enregistre. */
export interface AppData {
  /** Garde-robes de la boutique, une par personne (absent ou vide : aucun achat). */
  wardrobes?: Wardrobe[];
  /** Explications des baisses, une par mois (absent ou vide : aucune). */
  notes?: MonthNote[];
  /** Null tant que le premier lancement n'est pas fait. */
  settings: HouseholdSettings | null;
  accounts: Account[];
  months: MonthRecord[];
  budget: BudgetLine[];
  goals: Goal[];
  analyses: AnalysisRecord[];
}
