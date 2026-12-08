// Bilan du mois : quel mois proposer, quoi pré-remplir, et d'où vient la variation du patrimoine
// (l'argent mis de côté d'un côté, les gains ou pertes des placements de l'autre).
import { toHousehold } from './household';
import { addMonths, monthOf, type MonthKey } from './month';
import { accountRowsAt, previousRecordedMonth, isClosedAt } from './networth';
import { isInvestedType, type Account, type MonthRecord } from './types';

/** À partir de ce jour du mois, le bilan proposé est celui du mois en cours (la fin du mois approche). */
export const CHECKIN_FROM_DAY = 25;

/** Mois du bilan proposé : le mois en cours à partir du 25, sinon le mois précédent. */
export function defaultCheckinMonth(today: Date): MonthKey {
  const current = monthOf(today);
  return today.getDate() >= CHECKIN_FROM_DAY ? current : addMonths(current, -1);
}

/** Un solde connu et le mois de son relevé. */
export interface KnownBalance {
  month: MonthKey;
  amount: number;
}

/** Une ligne du bilan : un compte et les valeurs proposées dans le formulaire. */
export interface CheckinLine {
  account: Account;
  /** Dernier solde connu avant ce mois (mois exclu) ; null pour un compte jamais renseigné. */
  previous: KnownBalance | null;
  /**
   * Solde proposé : celui déjà enregistré pour ce mois ; sinon le dernier solde connu, sauf pour un placement
   * (sa valeur bouge chaque mois : la reprendre ferait passer le versement pour une perte) ; sinon null (case vide).
   */
  balance: number | null;
  /** Vrai pour un placement (PEA, assurance-vie…) : on demande aussi le versement du mois. */
  invested: boolean;
  /**
   * Versement proposé : celui déjà enregistré pour ce mois ; pour un nouveau bilan, le versement mensuel prévu.
   * Null : case vide (inconnu). Toujours null pour un compte qui n'est pas un placement.
   */
  contribution: number | null;
}

/** Ce que la personne a saisi pour un compte (null : case vide). */
export interface CheckinEntry {
  accountId: string;
  balance: number | null;
  contribution: number | null;
}

/** D'où vient la variation du patrimoine sur un mois. */
export interface MonthBreakdown {
  month: MonthKey;
  /** Patrimoine à la fin du mois. */
  total: number;
  /** Mois du bilan précédent (souvent le mois d'avant) ; null s'il n'y a aucun bilan avant ce mois. */
  since: MonthKey | null;
  /** Variation depuis le bilan précédent ; null s'il n'y a aucun solde avant ce mois. */
  change: number | null;
  /**
   * Vrai si au moins un mois sans bilan sépare ce mois du bilan précédent alors que des placements ont bougé :
   * les versements de ce mois manquant sont inconnus, l'épargne et l'effet des marchés ne se séparent pas.
   */
  gapBlocksSplit: boolean;
  /** Argent mis de côté : variation des comptes et livrets, plus les versements sur les placements. */
  saved: number | null;
  /** Gains ou pertes des placements : leur variation, moins les versements. */
  market: number | null;
  /** Placements mis à jour ce mois-ci sans versement indiqué : sans eux, le partage est impossible. */
  missingContributions: Account[];
  /** Comptes ouverts sans solde ce mois-ci : leur dernier solde connu est repris. */
  staleAccounts: Account[];
}

// Montant d'un compte dans une liste enregistrée. « hasOwn » écarte les noms hérités (« constructor »…).
function ownAmount(map: Readonly<Record<string, number>> | undefined, accountId: string): number | undefined {
  return map !== undefined && Object.hasOwn(map, accountId) ? map[accountId] : undefined;
}

function recordOf(months: readonly MonthRecord[], month: MonthKey): MonthRecord | undefined {
  return months.find((record) => record.month === month);
}

/** Dernier solde connu d'un compte avant le mois indiqué (mois exclu). */
export function previousBalance(
  months: readonly MonthRecord[],
  accountId: string,
  month: MonthKey,
): KnownBalance | null {
  let found: KnownBalance | null = null;
  for (const record of months) {
    const amount = ownAmount(record.balances, accountId);
    if (amount !== undefined && record.month < month && (found === null || record.month > found.month)) {
      found = { month: record.month, amount };
    }
  }
  return found;
}

/** Les lignes du bilan d'un mois : les comptes ouverts ce mois-là, avec les valeurs à pré-remplir. */
export function checkinLines(
  accounts: readonly Account[],
  months: readonly MonthRecord[],
  month: MonthKey,
): CheckinLine[] {
  const record = recordOf(months, month);
  return accounts
    .filter((account) => !isClosedAt(account, month))
    .map((account) => {
      const previous = previousBalance(months, account.id, month);
      const invested = isInvestedType(account.type);
      let contribution: number | null = null;
      if (invested) {
        // Bilan déjà enregistré : on montre ce qui a été saisi, sans rien inventer.
        contribution =
          record === undefined
            ? (account.monthlyContribution ?? null)
            : (ownAmount(record.contributions, account.id) ?? null);
      }
      const saved = ownAmount(record?.balances, account.id);
      let balance: number | null = saved ?? null;
      if (saved === undefined && !invested) {
        balance = previous?.amount ?? null;
      }
      return { account, previous, balance, invested, contribution };
    });
}

/**
 * Le bilan à enregistrer. Seuls les soldes renseignés sont gardés, avec leur versement s'il est indiqué.
 * Les comptes absents du formulaire (clôturés depuis, par exemple) gardent ce qui était déjà enregistré.
 */
export function buildMonthRecord(
  month: MonthKey,
  entries: readonly CheckinEntry[],
  savedAt: string,
  existing?: MonthRecord,
): MonthRecord {
  const shown = new Set(entries.map((entry) => entry.accountId));
  const balances: Record<string, number> = {};
  const contributions: Record<string, number> = {};
  for (const [accountId, amount] of Object.entries(existing?.balances ?? {})) {
    if (!shown.has(accountId)) {
      balances[accountId] = amount;
    }
  }
  for (const [accountId, amount] of Object.entries(existing?.contributions ?? {})) {
    if (!shown.has(accountId)) {
      contributions[accountId] = amount;
    }
  }
  for (const entry of entries) {
    if (entry.balance === null) {
      continue;
    }
    balances[entry.accountId] = entry.balance;
    if (entry.contribution !== null) {
      contributions[entry.accountId] = entry.contribution;
    }
  }
  const record: MonthRecord = { month, balances, savedAt, source: 'checkin' };
  if (Object.keys(contributions).length > 0) {
    record.contributions = contributions;
  }
  return record;
}

/** Les bilans, avec celui du mois remplacé par `record` (pour un aperçu avant enregistrement). */
export function withMonthRecord(months: readonly MonthRecord[], record: MonthRecord): MonthRecord[] {
  return [...months.filter((item) => item.month !== record.month), record].sort((a, b) =>
    a.month < b.month ? -1 : a.month > b.month ? 1 : 0,
  );
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/**
 * Variation du patrimoine sur un mois, séparée en deux parts :
 * - l'argent mis de côté (variation des comptes et livrets + versements sur les placements) ;
 * - l'effet des marchés (variation des placements − versements).
 * Un transfert d'un livret vers un PEA ne compte donc pas comme de l'épargne en plus.
 * Le partage n'est possible que si chaque placement mis à jour ce mois-ci a son versement (0 compris).
 */
export function monthBreakdown(
  accounts: readonly Account[],
  months: readonly MonthRecord[],
  month: MonthKey,
): MonthBreakdown {
  const household = toHousehold({ settings: null, accounts: [...accounts], months: [...months] });
  const rows = accountRowsAt(household, month);
  const since = previousRecordedMonth(household, month);
  const before = since === null ? [] : accountRowsAt(household, since);
  const record = recordOf(months, month);
  const total = sum(rows.map((row) => row.balance));
  const change = before.length === 0 ? null : total - sum(before.map((row) => row.balance));

  const missingContributions: Account[] = [];
  let market = 0;
  for (const row of rows) {
    if (row.isStale || !isInvestedType(row.account.type)) {
      continue;
    }
    const contribution = ownAmount(record?.contributions, row.account.id);
    if (contribution === undefined) {
      missingContributions.push(row.account);
      continue;
    }
    // Compte apparu ce mois-ci : il partait de 0.
    market += (row.monthChange ?? row.balance) - contribution;
  }

  const gapBlocksSplit =
    since !== null &&
    since !== addMonths(month, -1) &&
    rows.some((row) => !row.isStale && isInvestedType(row.account.type));
  const known = change !== null && missingContributions.length === 0 && !gapBlocksSplit;
  return {
    month,
    total,
    since,
    change,
    gapBlocksSplit,
    saved: known ? change - market : null,
    market: known ? market : null,
    missingContributions,
    staleAccounts: rows.filter((row) => row.isStale).map((row) => row.account),
  };
}

// ——— Chacun sa partie du bilan ———

/**
 * Date (ISO) à laquelle une personne a validé sa partie du bilan, ou null si elle ne l'a pas fait.
 * Un mois repris de l'Excel n'a pas de partie validée. Un bilan enregistré avant le 2026-12-08 (sans `done`)
 * compte comme fait par tout le monde, à sa date d'enregistrement.
 */
export function personDoneAt(record: MonthRecord | undefined, personId: string): string | null {
  if (record === undefined || record.source === 'import') {
    return null;
  }
  if (record.done === undefined) {
    return record.savedAt;
  }
  return Object.hasOwn(record.done, personId) ? (record.done[personId] ?? null) : null;
}

/**
 * Le bilan `record`, marqué comme validé par `personId` à la date `savedAt`.
 * Les validations déjà présentes sont gardées ; un ancien bilan sans `done` garde « fait par tout le monde »
 * pour les autres personnes, pour que personne ne perde l'XP d'un mois déjà compté.
 */
export function withPersonDone(
  record: MonthRecord,
  existing: MonthRecord | undefined,
  personId: string,
  peopleIds: readonly string[],
  savedAt: string,
): MonthRecord {
  const before: Record<string, string> = {};
  for (const id of peopleIds) {
    const at = personDoneAt(existing, id);
    if (at !== null) {
      before[id] = at;
    }
  }
  return { ...record, done: { ...before, [personId]: savedAt } };
}
