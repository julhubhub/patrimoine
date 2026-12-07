// Budget d'un mois type : revenus, dépenses et épargne prévue, et la part de chaque personne.
// Une ligne commune se partage selon sa règle : au prorata des revenus, à parts égales, ou selon une part choisie.
// L'épargne prévue vient du versement mensuel de chaque compte (une seule source, voir accountSavingLines).
// Décisions : docs/DECISIONS.md (« Étape 6 : le budget », « V1, lot 3 »).
import type { MonthKey } from './month';
import { isClosedAt } from './networth';
import { SHARED, type Account, type BudgetLine, type Person } from './types';

/** Début de l'identifiant des lignes tirées des comptes : elles ne sont jamais enregistrées dans le budget. */
export const ACCOUNT_LINE_PREFIX = 'compte:';

/**
 * L'épargne prévue du mois type : une ligne par compte ouvert qui a un versement mensuel prévu.
 * Le versement appartient au titulaire du compte.
 */
export function accountSavingLines(accounts: readonly Account[], month: MonthKey): BudgetLine[] {
  const lines: BudgetLine[] = [];
  for (const account of accounts) {
    const amount = account.monthlyContribution ?? 0;
    if (amount > 0 && !isClosedAt(account, month)) {
      lines.push({
        id: ACCOUNT_LINE_PREFIX + account.id,
        kind: 'saving',
        label: account.name,
        amount,
        owner: account.ownerId,
        split: 'equal',
        firstShare: 0.5,
      });
    }
  }
  return lines;
}

/** Nom comparable : sans majuscules, accents ni espaces en trop (« Livret  a » = « livret A »). */
function comparableName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Le compte qui porte déjà une ancienne ligne d'épargne : même titulaire, même nom, et un versement prévu.
 * La ligne est alors un doublon du versement du compte, et elle n'est plus comptée.
 */
export function coveringAccount(line: BudgetLine, accounts: readonly Account[], month: MonthKey): Account | null {
  const name = comparableName(line.label);
  return (
    accounts.find(
      (account) =>
        account.ownerId === line.owner &&
        (account.monthlyContribution ?? 0) > 0 &&
        !isClosedAt(account, month) &&
        comparableName(account.name) === name,
    ) ?? null
  );
}

/** Une ancienne ligne d'épargne du budget, et le compte qui la porte déjà (null : elle compte encore). */
export interface LegacySaving {
  line: BudgetLine;
  coveredBy: Account | null;
}

/** Les anciennes lignes d'épargne saisies dans le budget, d'avant le versement porté par le compte. */
export function legacySavings(
  data: { budget: readonly BudgetLine[]; accounts: readonly Account[] },
  month: MonthKey,
): LegacySaving[] {
  return data.budget
    .filter((line) => line.kind === 'saving')
    .map((line) => ({ line, coveredBy: coveringAccount(line, data.accounts, month) }));
}

/**
 * Toutes les lignes du mois type : celles du budget, plus l'épargne prévue des comptes.
 * Une ancienne ligne d'épargne reste comptée tant qu'elle n'est pas réglée (rattachée à un compte ou supprimée),
 * sauf si elle fait doublon avec le versement d'un compte (coveringAccount) : rien ne disparaît en silence,
 * et rien n'est compté deux fois.
 */
export function budgetLines(data: { budget: readonly BudgetLine[]; accounts: readonly Account[] }, month: MonthKey): BudgetLine[] {
  const kept = data.budget.filter((line) => line.kind !== 'saving' || coveringAccount(line, data.accounts, month) === null);
  return [...kept, ...accountSavingLines(data.accounts, month)];
}

/** Les montants d'un mois type, pour une personne ou pour le foyer. */
export interface BudgetTotals {
  income: number;
  /** Dépenses communes (pour une personne : sa part). */
  sharedExpenses: number;
  /** Dépenses d'une seule personne. */
  personalExpenses: number;
  /** Épargne prévue (pour une personne : ses lignes et sa part des lignes communes). */
  savings: number;
  /** Revenus − dépenses − épargne prévue. Négatif : le budget dépasse les revenus. */
  remaining: number;
}

export interface PersonBudget extends BudgetTotals {
  personId: string;
}

export interface BudgetSummary {
  /** Dans l'ordre des personnes du foyer. */
  people: PersonBudget[];
  household: BudgetTotals;
  /** Part de chaque personne dans les revenus personnels (somme = 1), ou null si aucun revenu n'est saisi. */
  incomeShares: ReadonlyMap<string, number> | null;
  /** Lignes rattachées à une personne inconnue : comptées pour le foyer seulement. */
  unassignedLines: number;
}

/** Les montants sont additionnés en centimes entiers : pas d'erreur d'arrondi du type 0,1 + 0,2. */
function toCents(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * Part de chaque personne dans le total des revenus personnels : la base du partage « au prorata des revenus ».
 * Les revenus communs n'y entrent pas (ils sont eux-mêmes partagés). Null si personne n'a de revenu.
 */
export function incomeShares(lines: readonly BudgetLine[], people: readonly Person[]): Map<string, number> | null {
  const cents = new Map(people.map((person) => [person.id, 0]));
  for (const line of lines) {
    const current = cents.get(line.owner);
    if (line.kind === 'income' && current !== undefined) {
      cents.set(line.owner, current + toCents(line.amount));
    }
  }
  const total = [...cents.values()].reduce((sum, value) => sum + value, 0);
  if (total <= 0) {
    return null;
  }
  return new Map([...cents].map(([personId, value]) => [personId, value / total]));
}

/** Poids de chaque personne (dans l'ordre du foyer, somme = 1) pour une ligne commune. */
export function splitWeights(
  line: BudgetLine,
  people: readonly Person[],
  shares: ReadonlyMap<string, number> | null,
): number[] {
  if (people.length === 0) {
    return [];
  }
  if (line.split === 'income' && shares !== null) {
    return people.map((person) => shares.get(person.id) ?? 0);
  }
  if (line.split === 'custom' && people.length > 1) {
    // La part choisie va à la première personne ; le reste est partagé à parts égales entre les autres.
    const others = (1 - line.firstShare) / (people.length - 1);
    return people.map((_, index) => (index === 0 ? line.firstShare : others));
  }
  // À parts égales, et aussi pour le prorata tant qu'aucun revenu n'est saisi.
  return people.map(() => 1 / people.length);
}

/**
 * Répartit un montant selon des poids, au centime près et sans perdre de centime :
 * chacun reçoit sa part arrondie au centime inférieur, puis les centimes restants vont aux plus grands restes.
 */
export function allocate(amount: number, weights: readonly number[]): number[] {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (weightSum <= 0) {
    return weights.map(() => 0);
  }
  const total = toCents(amount);
  const exact = weights.map((weight) => (total * weight) / weightSum);
  const cents = exact.map((value) => Math.floor(value));
  let left = total - cents.reduce((sum, value) => sum + value, 0);
  const byRest = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of byRest) {
    if (left <= 0) {
      break;
    }
    cents[index] = (cents[index] ?? 0) + 1;
    left -= 1;
  }
  return cents.map((value) => value / 100);
}

/**
 * Ce que chaque personne porte d'une ligne : tout, si la ligne est à elle ; sa part, si la ligne est commune.
 * Vide si la ligne appartient à une personne inconnue.
 */
export function lineShares(
  line: BudgetLine,
  people: readonly Person[],
  shares: ReadonlyMap<string, number> | null,
): Map<string, number> {
  if (line.owner === SHARED) {
    const parts = allocate(line.amount, splitWeights(line, people, shares));
    return new Map(people.map((person, index) => [person.id, parts[index] ?? 0]));
  }
  return people.some((person) => person.id === line.owner) ? new Map([[line.owner, line.amount]]) : new Map();
}

interface CentTotals {
  income: number;
  sharedExpenses: number;
  personalExpenses: number;
  savings: number;
}

function emptyTotals(): CentTotals {
  return { income: 0, sharedExpenses: 0, personalExpenses: 0, savings: 0 };
}

function addLine(totals: CentTotals, line: BudgetLine, cents: number): void {
  if (line.kind === 'income') {
    totals.income += cents;
  } else if (line.kind === 'saving') {
    totals.savings += cents;
  } else if (line.owner === SHARED) {
    totals.sharedExpenses += cents;
  } else {
    totals.personalExpenses += cents;
  }
}

function fromCents(totals: CentTotals): BudgetTotals {
  return {
    income: totals.income / 100,
    sharedExpenses: totals.sharedExpenses / 100,
    personalExpenses: totals.personalExpenses / 100,
    savings: totals.savings / 100,
    remaining: (totals.income - totals.sharedExpenses - totals.personalExpenses - totals.savings) / 100,
  };
}

/** Les totaux du mois type : pour chaque personne (sa part des lignes communes comprise) et pour le foyer. */
export function budgetSummary(lines: readonly BudgetLine[], people: readonly Person[]): BudgetSummary {
  const shares = incomeShares(lines, people);
  const perPerson = new Map(people.map((person) => [person.id, emptyTotals()]));
  const household = emptyTotals();
  let unassignedLines = 0;
  for (const line of lines) {
    addLine(household, line, toCents(line.amount));
    const parts = lineShares(line, people, shares);
    if (parts.size === 0) {
      unassignedLines += 1;
    }
    for (const [personId, amount] of parts) {
      const totals = perPerson.get(personId);
      if (totals !== undefined) {
        addLine(totals, line, toCents(amount));
      }
    }
  }
  return {
    people: people.map((person) => ({ personId: person.id, ...fromCents(perPerson.get(person.id) ?? emptyTotals()) })),
    household: fromCents(household),
    incomeShares: shares,
    unassignedLines,
  };
}

/** Part des revenus mise de côté (0,2 = 20 %), ou null sans revenu. */
export function savingsRate(totals: BudgetTotals): number | null {
  return totals.income > 0 ? totals.savings / totals.income : null;
}
