// Calculs du patrimoine : soldes à une date, évolution, variations, répartition et disponibilité.
// Fonctions « pures » : mêmes données en entrée, même résultat, et rien d'autre n'est modifié.
import { addMonths, monthRange, type MonthKey } from './month';
import { DEFAULT_LIQUIDITY, type Account, type AccountType, type Household, type Liquidity, type Person, type Snapshot } from './types';

/** Personne à afficher : son identifiant, ou null pour tout le foyer. */
export type OwnerFilter = string | null;

/** Valeur d'un compte à la fin d'un mois. */
export interface AccountValue {
  account: Account;
  /** Solde retenu, en euros. */
  balance: number;
  /** Mois du relevé utilisé. */
  asOf: MonthKey;
  /** Vrai si le compte n'a pas de relevé ce mois-là : on reprend son dernier solde connu. */
  isStale: boolean;
}

/** Une ligne de la liste des comptes. */
export interface AccountRow extends AccountValue {
  /**
   * Différence avec le bilan précédent (le dernier mois qui a au moins un relevé, souvent le mois d'avant),
   * en euros ; null si le compte n'existait pas encore ou s'il n'y a pas de bilan précédent.
   */
  monthChange: number | null;
}

/** Un point de la courbe d'évolution. */
export interface SeriesPoint {
  month: MonthKey;
  total: number;
}

/** Une variation entre deux mois. */
export interface Variation {
  /** Différence en euros. */
  amount: number;
  /** Différence rapportée au point de départ (0,05 = +5 %) ; null si le départ vaut 0. */
  ratio: number | null;
}

/** Une famille de comptes (livrets, PEA…) et son total. */
export interface TypeGroup {
  type: AccountType;
  total: number;
  /** Part dans le total des familles positives, entre 0 et 1 (0 si la famille est négative ou nulle). */
  share: number;
  /** Comptes de la famille, du plus gros au plus petit. */
  accounts: AccountRow[];
}

/** Total d'une personne. */
export interface OwnerTotal {
  person: Person;
  total: number;
}

/** Argent disponible tout de suite, et argent bloqué (épargne salariale, par exemple). */
export interface Availability {
  /** Retirable tout de suite, sans perte. */
  available: number;
  /** Retirable avec un délai, une pénalité, ou une valeur qui varie. */
  mobilizable: number;
  /** Indisponible avant une date ou un événement. */
  locked: number;
  /** Date de déblocage la plus proche parmi les comptes bloqués (AAAA-MM-JJ) ; null si aucune n'est connue. */
  nextUnlock: string | null;
}

/** Période affichée sur la courbe : 1 an glissant ou tout l'historique. */
export type Period = 'year' | 'all';

/** Tout ce qu'affiche le tableau de bord. */
export interface DashboardSummary {
  /** Mois du dernier bilan. */
  month: MonthKey;
  total: number;
  /** Mois du bilan précédent (pour écrire « en un mois » ou « depuis fin septembre ») ; null s'il n'y en a pas. */
  previousMonth: MonthKey | null;
  changes: {
    /** Variation depuis le bilan précédent. */
    sincePrevious: Variation | null;
    year: Variation | null;
    sinceStart: Variation | null;
  };
  series: SeriesPoint[];
  groups: TypeGroup[];
  owners: OwnerTotal[];
  availability: Availability;
  /** Nombre de comptes sans relevé le mois du dernier bilan. */
  staleCount: number;
  /** Mois sans aucun bilan, sur les 12 mois qui précèdent le dernier bilan (du plus ancien au plus récent). */
  missingMonths: MonthKey[];
}

type SnapshotIndex = Map<string, Snapshot[]>;

function matchesOwner(account: Account, owner: OwnerFilter): boolean {
  return owner === null || account.ownerId === owner;
}

// Relevés regroupés par compte, du plus ancien au plus récent. Le tri est stable :
// si un mois a été saisi deux fois pour un compte, c'est la dernière saisie qui compte.
function indexSnapshots(snapshots: readonly Snapshot[]): SnapshotIndex {
  const index: SnapshotIndex = new Map();
  for (const snapshot of snapshots) {
    const list = index.get(snapshot.accountId);
    if (list) {
      list.push(snapshot);
    } else {
      index.set(snapshot.accountId, [snapshot]);
    }
  }
  for (const list of index.values()) {
    list.sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0));
  }
  return index;
}

function latestAtOrBefore(list: readonly Snapshot[], month: MonthKey): Snapshot | undefined {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const snapshot = list[i];
    if (snapshot !== undefined && snapshot.month <= month) {
      return snapshot;
    }
  }
  return undefined;
}

function valuesAt(
  accounts: readonly Account[],
  index: SnapshotIndex,
  month: MonthKey,
  owner: OwnerFilter,
): AccountValue[] {
  const values: AccountValue[] = [];
  for (const account of accounts) {
    if (!matchesOwner(account, owner) || isClosedAt(account, month)) {
      continue;
    }
    const snapshot = latestAtOrBefore(index.get(account.id) ?? [], month);
    // Aucun relevé jusque-là : le compte n'existait pas encore.
    if (snapshot === undefined) {
      continue;
    }
    values.push({
      account,
      balance: snapshot.balance,
      asOf: snapshot.month,
      isStale: snapshot.month !== month,
    });
  }
  return values;
}

function sumBalances(values: readonly AccountValue[]): number {
  return values.reduce((sum, value) => sum + value.balance, 0);
}

function rowsAt(
  accounts: readonly Account[],
  index: SnapshotIndex,
  month: MonthKey,
  owner: OwnerFilter,
  previousMonth: MonthKey | null,
): AccountRow[] {
  const previous = new Map(
    previousMonth === null
      ? []
      : valuesAt(accounts, index, previousMonth, owner).map((value) => [value.account.id, value.balance]),
  );
  return valuesAt(accounts, index, month, owner).map((value) => {
    const before = previous.get(value.account.id);
    return { ...value, monthChange: before === undefined ? null : value.balance - before };
  });
}

function seriesUntil(
  accounts: readonly Account[],
  index: SnapshotIndex,
  end: MonthKey,
  owner: OwnerFilter,
): SeriesPoint[] {
  // La courbe commence au premier relevé des comptes affichés.
  let start: MonthKey | null = null;
  for (const account of accounts) {
    const first = matchesOwner(account, owner) ? index.get(account.id)?.[0] : undefined;
    if (first !== undefined && (start === null || first.month < start)) {
      start = first.month;
    }
  }
  if (start === null) {
    return [];
  }
  return monthRange(start, end).map((month) => ({
    month,
    total: sumBalances(valuesAt(accounts, index, month, owner)),
  }));
}

/** Mois du dernier bilan : le mois le plus récent qui a au moins un relevé. */
export function latestMonth(household: Household): MonthKey | null {
  let latest: MonthKey | null = null;
  for (const snapshot of household.snapshots) {
    if (latest === null || snapshot.month > latest) {
      latest = snapshot.month;
    }
  }
  return latest;
}

/** Les mois qui ont au moins un relevé (un bilan, saisi ou importé), du plus ancien au plus récent. */
export function recordedMonths(household: Household): MonthKey[] {
  return [...new Set(household.snapshots.map((snapshot) => snapshot.month))].sort();
}

/**
 * Le bilan précédent : le dernier mois avant celui indiqué qui a au moins un relevé.
 * Si octobre n'a pas de bilan, le bilan précédent de novembre est septembre. Null s'il n'y en a pas.
 */
export function previousRecordedMonth(household: Household, month: MonthKey): MonthKey | null {
  let previous: MonthKey | null = null;
  for (const snapshot of household.snapshots) {
    if (snapshot.month < month && (previous === null || snapshot.month > previous)) {
      previous = snapshot.month;
    }
  }
  return previous;
}

/**
 * Les mois sans aucun bilan entre le premier relevé et le mois indiqué (exclu), limités aux
 * `within` derniers mois : un trou ancien de l'historique importé n'est plus à combler.
 */
export function missingMonths(household: Household, month: MonthKey, within = 12): MonthKey[] {
  const recorded = new Set(recordedMonths(household));
  const first = [...recorded][0];
  if (first === undefined) {
    return [];
  }
  const start = addMonths(month, -within) > first ? addMonths(month, -within) : first;
  return monthRange(start, month).filter((candidate) => candidate !== month && !recorded.has(candidate));
}

/** Les comptes à la fin du mois, avec leur variation depuis le bilan précédent. */
export function accountRowsAt(household: Household, month: MonthKey, owner: OwnerFilter = null): AccountRow[] {
  return rowsAt(
    household.accounts,
    indexSnapshots(household.snapshots),
    month,
    owner,
    previousRecordedMonth(household, month),
  );
}

/**
 * Évolution du patrimoine mois par mois : du premier relevé des comptes affichés
 * jusqu'au dernier bilan du foyer. Un compte sans relevé garde son dernier solde connu.
 */
export function netWorthSeries(household: Household, owner: OwnerFilter = null): SeriesPoint[] {
  const end = latestMonth(household);
  if (end === null) {
    return [];
  }
  return seriesUntil(household.accounts, indexSnapshots(household.snapshots), end, owner);
}

/** Points de la courbe pour la période choisie : « 1 an » garde les 12 derniers mois et le mois de départ. */
export function seriesForPeriod(series: readonly SeriesPoint[], period: Period): SeriesPoint[] {
  const last = series.at(-1);
  if (period === 'all' || last === undefined) {
    return [...series];
  }
  const from = addMonths(last.month, -12);
  return series.filter((point) => point.month >= from);
}

/** Variation entre deux mois de la courbe ; null si l'un des deux mois n'y figure pas. */
export function variationBetween(series: readonly SeriesPoint[], from: MonthKey, to: MonthKey): Variation | null {
  const start = series.find((point) => point.month === from);
  const end = series.find((point) => point.month === to);
  if (start === undefined || end === undefined) {
    return null;
  }
  const amount = end.total - start.total;
  // Valeur absolue : passer de -100 € à +800 € reste une hausse.
  return { amount, ratio: start.total === 0 ? null : amount / Math.abs(start.total) };
}

/** Regroupe les comptes par famille, de la plus grosse à la plus petite. */
export function groupByType(rows: readonly AccountRow[]): TypeGroup[] {
  const groups = new Map<AccountType, TypeGroup>();
  for (const row of rows) {
    const group = groups.get(row.account.type) ?? { type: row.account.type, total: 0, share: 0, accounts: [] };
    group.total += row.balance;
    group.accounts.push(row);
    groups.set(row.account.type, group);
  }
  const list = [...groups.values()];
  // Les parts se calculent sur les familles positives : un découvert ne peut pas être une « part ».
  const positiveTotal = list.reduce((sum, group) => sum + Math.max(group.total, 0), 0);
  for (const group of list) {
    group.share = positiveTotal > 0 && group.total > 0 ? group.total / positiveTotal : 0;
    group.accounts.sort((a, b) => b.balance - a.balance);
  }
  return list.sort((a, b) => b.total - a.total);
}

/** Total de chaque personne. */
export function totalsByOwner(people: readonly Person[], values: readonly AccountValue[]): OwnerTotal[] {
  return people.map((person) => ({
    person,
    total: sumBalances(values.filter((value) => value.account.ownerId === person.id)),
  }));
}

/** Vrai si le compte est clôturé à ce mois-là : il ne compte plus dans le patrimoine. */
export function isClosedAt(account: Account, month: MonthKey): boolean {
  return account.closedFrom !== undefined && month >= account.closedFrom;
}

/**
 * Disponibilité d'un compte à la fin du mois indiqué :
 * 1. une date de déblocage encore à venir rend le compte bloqué, quoi qu'on ait choisi ;
 * 2. sinon, le choix fait à la main dans les Réglages ;
 * 3. sinon, le niveau du type de compte (DEFAULT_LIQUIDITY).
 * Une fois la date passée, un compte bloqué par nature (épargne salariale…) devient mobilisable.
 */
export function liquidityOf(account: Account, month: MonthKey): Liquidity {
  if (account.lockedUntil !== undefined && account.lockedUntil.slice(0, 7) > month) {
    return 'locked';
  }
  const chosen = account.liquidity ?? DEFAULT_LIQUIDITY[account.type];
  return account.lockedUntil !== undefined && chosen === 'locked' ? 'mobilizable' : chosen;
}

/** Vrai si l'argent du compte est bloqué à la fin du mois indiqué. */
export function isLocked(account: Account, month: MonthKey): boolean {
  return liquidityOf(account, month) === 'locked';
}

/** Répartit l'argent entre disponible, mobilisable et bloqué, à la fin du mois indiqué. */
export function availabilityOf(values: readonly AccountValue[], month: MonthKey): Availability {
  const totals: Record<Liquidity, number> = { available: 0, mobilizable: 0, locked: 0 };
  let nextUnlock: string | null = null;
  for (const value of values) {
    const level = liquidityOf(value.account, month);
    totals[level] += value.balance;
    const { lockedUntil } = value.account;
    if (level === 'locked' && lockedUntil !== undefined && (nextUnlock === null || lockedUntil < nextUnlock)) {
      nextUnlock = lockedUntil;
    }
  }
  return { ...totals, nextUnlock };
}

/** Tout ce qu'affiche le tableau de bord, pour une personne ou tout le foyer. Null s'il n'y a aucun relevé. */
export function summarize(household: Household, owner: OwnerFilter = null): DashboardSummary | null {
  const month = latestMonth(household);
  if (month === null) {
    return null;
  }
  const index = indexSnapshots(household.snapshots);
  const previousMonth = previousRecordedMonth(household, month);
  const rows = rowsAt(household.accounts, index, month, owner, previousMonth);
  const series = seriesUntil(household.accounts, index, month, owner);
  const first = series[0];
  return {
    month,
    total: sumBalances(rows),
    previousMonth,
    changes: {
      sincePrevious: previousMonth === null ? null : variationBetween(series, previousMonth, month),
      year: variationBetween(series, addMonths(month, -12), month),
      sinceStart:
        first !== undefined && first.month !== month ? variationBetween(series, first.month, month) : null,
    },
    series,
    groups: groupByType(rows),
    owners: totalsByOwner(household.people, rows),
    availability: availabilityOf(rows, month),
    staleCount: rows.filter((row) => row.isStale).length,
    missingMonths: missingMonths(household, month),
  };
}
