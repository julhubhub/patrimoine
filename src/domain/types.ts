// Modèle de données du patrimoine : personnes, comptes et relevés mensuels.
// Décision et raisons : docs/DECISIONS.md (« Modèle de données du patrimoine »).
import type { MonthKey } from './month';

/** Une personne du foyer. Son nom est une donnée : jamais écrit en dur dans le code. */
export interface Person {
  id: string;
  name: string;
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

/** Nom affiché pour chaque famille de comptes. */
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

/** Un compte ou un placement. Il appartient à une seule personne (pas de compte commun). */
export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** Identifiant de la personne titulaire (Person.id). */
  ownerId: string;
  /** Date (AAAA-MM-JJ) à partir de laquelle l'argent est disponible. Absente : disponible. */
  lockedUntil?: string;
}

/** Le solde d'un compte à la fin d'un mois, saisi lors du bilan mensuel. */
export interface Snapshot {
  accountId: string;
  month: MonthKey;
  /** Solde en euros à la fin du mois. */
  balance: number;
}

/** Toutes les données du foyer. */
export interface Household {
  people: Person[];
  accounts: Account[];
  snapshots: Snapshot[];
}
