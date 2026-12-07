// Préparation de l'import : les personnes, comptes et bilans à créer à partir de l'historique lu dans le fichier,
// et ce que cela change. Rien n'est écrit ici : l'écran montre cet aperçu, puis enregistre (importWrites, data/actions.ts).
import { CHECKIN_FROM_DAY } from '../domain/checkin';
import { toHousehold } from '../domain/household';
import { addMonths, formatMonthLong, monthOf, type MonthKey } from '../domain/month';
import { netWorthSeries, type SeriesPoint } from '../domain/networth';
import {
  DEFAULT_PROFILE,
  type Account,
  type AccountType,
  type AppData,
  type HouseholdSettings,
  type MonthRecord,
  type Person,
} from '../domain/types';
import { normalizeText, type HistoryColumn, type HistoryRow, type ParsedHistory } from './history';
import { ImportError } from './zip';

/**
 * Sens des colonnes « Capital <mois> » :
 * - « start » : soldes relevés au début du mois nommé, donc ceux de la fin du mois précédent ;
 * - « end » : soldes de la fin du mois nommé.
 */
export type Convention = 'start' | 'end';

/** Choix « créer une nouvelle personne » pour un titulaire du fichier. */
export const NEW_PERSON = 'new';

export const NO_PEOPLE =
  'Le fichier n’indique pas à qui appartiennent les comptes (colonne « Personne ») : indiquez d’abord vos prénoms, puis recommencez l’import.';

/** Ce que la personne a modifié dans l'aperçu ; le reste prend la valeur proposée. */
export interface ImportChoices {
  convention: Convention;
  /** Personne du foyer pour un titulaire du fichier (nom simplifié → identifiant de personne, ou NEW_PERSON). */
  people?: Readonly<Record<string, string>>;
  /** Famille d'un nouveau compte (identifiant du compte → famille). */
  types?: Readonly<Record<string, AccountType>>;
  /** Date de déblocage d'un nouveau compte (identifiant du compte → AAAA-MM-JJ, ou '' pour aucune). */
  lockedUntil?: Readonly<Record<string, string>>;
}

/** À qui revient un titulaire du fichier. */
export interface PersonMapping {
  /** Nom simplifié : la clé de ImportChoices.people. */
  key: string;
  /** Nom tel qu'il est écrit dans le fichier. */
  fileName: string;
  personId: string;
  /** Vrai si cette personne sera créée par l'import. */
  isNew: boolean;
}

/** Un compte concerné par l'import. */
export interface PlannedAccount {
  account: Account;
  /** Faux si le compte existe déjà dans l'application : il est repris tel quel, seuls ses soldes sont ajoutés. */
  isNew: boolean;
  ownerName: string;
  firstMonth: MonthKey;
  lastMonth: MonthKey;
  lastBalance: number;
}

export interface ImportPlan {
  /** Réglages à enregistrer (avec les nouvelles personnes), ou null s'ils ne changent pas. */
  settings: HouseholdSettings | null;
  people: PersonMapping[];
  accounts: PlannedAccount[];
  /** Bilans à enregistrer, déjà fusionnés avec ceux qui existent ; ceux qui ne changent pas sont omis. */
  months: MonthRecord[];
  /** Mois couverts par le fichier, du plus ancien au plus récent. */
  importedMonths: MonthKey[];
  /** Mois déjà enregistrés dont des soldes vont être remplacés par ceux du fichier. */
  replacedMonths: MonthKey[];
  /** Patrimoine total à la fin de chaque mois importé, tel que l'application l'affichera après l'import. */
  totals: SeriesPoint[];
  /** Ce qui a été ignoré ou complété, à montrer avant l'import. */
  warnings: string[];
}

/** Mois du bilan qui reçoit les soldes d'une colonne. */
export function monthForColumn(column: HistoryColumn, convention: Convention): MonthKey {
  return convention === 'start' ? addMonths(column.labelMonth, -1) : column.labelMonth;
}

/**
 * Sens des colonnes proposé : « début de mois » quand la dernière colonne nomme le mois en cours avant le 25
 * (ses soldes de fin de mois ne peuvent pas encore être connus) ou un mois à venir ; sinon « fin de mois ».
 */
export function suggestConvention(history: ParsedHistory, today: Date): Convention {
  const latest = history.columns.reduce<MonthKey>(
    (max, column) => (column.labelMonth > max ? column.labelMonth : max),
    '0000-01',
  );
  const current = monthOf(today);
  return latest > current || (latest === current && today.getDate() < CHECKIN_FROM_DAY) ? 'start' : 'end';
}

/** Empreinte courte et stable d'un texte (FNV-1a sur 32 bits) : le même compte garde le même identifiant. */
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  for (let copy = 2; used.has(id); copy += 1) {
    id = `${base}-${copy}`;
  }
  used.add(id);
  return id;
}

/** Parts égales d'un montant, au centime près, dont la somme redonne exactement le montant. */
export function splitAmount(amount: number, parts: number): number[] {
  const cents = Math.round(amount * 100);
  const base = Math.trunc(cents / parts);
  const rest = cents - base * parts;
  return Array.from({ length: parts }, (_, index) => (base + (index < Math.abs(rest) ? Math.sign(rest) : 0)) / 100);
}

const DATE_KEY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

interface ResolvedPeople {
  all: Person[];
  added: Person[];
  mappings: PersonMapping[];
}

function resolvePeople(
  history: ParsedHistory,
  settings: HouseholdSettings | null,
  choices: Readonly<Record<string, string>>,
): ResolvedPeople {
  const existing = settings?.people ?? [];
  const all = [...existing];
  const added: Person[] = [];
  const mappings: PersonMapping[] = [];
  const usedIds = new Set(existing.map((person) => person.id));
  for (const fileName of history.ownerNames) {
    const key = normalizeText(fileName);
    const choice = choices[key];
    const chosen = existing.find((person) => person.id === choice);
    const sameName = choice === NEW_PERSON ? undefined : existing.find((person) => normalizeText(person.name) === key);
    const match = chosen ?? sameName;
    if (match !== undefined) {
      mappings.push({ key, fileName, personId: match.id, isNew: false });
      continue;
    }
    const person: Person = { id: uniqueId(`xl-p-${fingerprint(key)}`, usedIds), name: fileName };
    all.push(person);
    added.push(person);
    mappings.push({ key, fileName, personId: person.id, isNew: true });
  }
  if (all.length === 0) {
    throw new ImportError(NO_PEOPLE);
  }
  return { all, added, mappings };
}

function sameInstitution(a: string | undefined, b: string | null): boolean {
  return a === undefined || b === null || normalizeText(a) === normalizeText(b);
}

function newAccount(
  id: string,
  name: string,
  owner: Person,
  row: HistoryRow,
  monthly: number | null,
  choices: ImportChoices,
): Account {
  const type = choices.types?.[id] ?? row.type;
  const account: Account = { id, name, type, ownerId: owner.id };
  if (row.institution !== null) {
    account.institution = row.institution;
  }
  const lockedUntil = choices.lockedUntil?.[id] ?? row.lockedUntil ?? '';
  if (DATE_KEY.test(lockedUntil)) {
    account.lockedUntil = lockedUntil;
  }
  if (monthly !== null && monthly > 0) {
    account.monthlyContribution = monthly;
  }
  if (row.employerStock && type === 'employee_savings') {
    account.employerStock = true;
  }
  return account;
}

/** L'aperçu de l'import : ce qui sera créé, complété ou remplacé. Lève une ImportError si l'import est impossible. */
export function buildImportPlan(
  history: ParsedHistory,
  data: Pick<AppData, 'settings' | 'accounts' | 'months'>,
  choices: ImportChoices,
  today: Date,
): ImportPlan {
  const warnings = [...history.warnings];

  // Mois couverts : un mois pas encore commencé est écarté ; deux colonnes du même mois, la plus à droite l'emporte.
  const current = monthOf(today);
  const byMonth = new Map<MonthKey, HistoryColumn>();
  for (const column of history.columns) {
    const month = monthForColumn(column, choices.convention);
    if (month > current) {
      warnings.push(`Colonne « ${column.label} » ignorée : ${formatMonthLong(month)} n’a pas encore commencé.`);
      continue;
    }
    const previous = byMonth.get(month);
    if (previous !== undefined) {
      warnings.push(
        `« ${previous.label} » et « ${column.label} » portent sur le même mois (${formatMonthLong(month)}) : seule la seconde est reprise.`,
      );
    }
    byMonth.set(month, column);
  }
  const importedMonths = [...byMonth.keys()].sort();
  const monthOfColumn = new Map([...byMonth].map(([month, column]) => [column.index, month]));

  const people = resolvePeople(history, data.settings, choices.people ?? {});
  const personOf = new Map(people.mappings.map((mapping) => [mapping.key, mapping.personId]));

  // Comptes : un par ligne, ou un par personne pour une ligne sans titulaire (partagée à parts égales).
  const planned: PlannedAccount[] = [];
  const balances = new Map<MonthKey, Record<string, number>>();
  const usedIds = new Set<string>();
  const claimed = new Set<string>();
  const gaps: string[] = [];
  for (const row of history.rows) {
    const owners =
      row.ownerName === null
        ? people.all
        : people.all.filter((person) => person.id === personOf.get(normalizeText(row.ownerName ?? '')));
    const share = owners.length === 2 ? ' (moitié)' : owners.length > 2 ? ` (1/${owners.length})` : '';
    const name = `${row.name.slice(0, 80 - share.length)}${share}`;
    const monthlyParts = row.monthly === null ? null : splitAmount(row.monthly, owners.length);
    for (const [part, owner] of owners.entries()) {
      const id = uniqueId(`xl-${fingerprint(owners.length > 1 ? `${row.key}|${owner.id}` : row.key)}`, usedIds);
      const values = new Map<MonthKey, number>();
      for (const [index, amount] of row.values) {
        const month = monthOfColumn.get(index);
        const value = owners.length > 1 ? splitAmount(amount, owners.length)[part] : amount;
        if (month !== undefined && value !== undefined) {
          values.set(month, value);
        }
      }
      const months = importedMonths.filter((month) => values.has(month));
      const firstMonth = months[0];
      const lastMonth = months.at(-1);
      const lastBalance = lastMonth === undefined ? undefined : values.get(lastMonth);
      if (firstMonth === undefined || lastMonth === undefined || lastBalance === undefined) {
        warnings.push(`« ${row.name} » (ligne ${row.line}) ignoré : aucun solde dans les mois repris.`);
        continue;
      }
      const existing =
        data.accounts.find((account) => account.id === id) ??
        data.accounts.find(
          (account) =>
            !claimed.has(account.id) &&
            account.ownerId === owner.id &&
            normalizeText(account.name) === normalizeText(name) &&
            sameInstitution(account.institution, row.institution),
        );
      const account = existing ?? newAccount(id, name, owner, row, monthlyParts?.[part] ?? null, choices);
      claimed.add(account.id);
      planned.push({ account, isNew: existing === undefined, ownerName: owner.name, firstMonth, lastMonth, lastBalance });
      for (const [month, value] of values) {
        balances.set(month, { ...balances.get(month), [account.id]: value });
      }
      for (const month of importedMonths.filter((item) => item > firstMonth && !values.has(item))) {
        gaps.push(`${name} (${owner.name}), « ${byMonth.get(month)?.label ?? month} »`);
      }
    }
  }
  if (gaps.length > 0) {
    const shown = gaps.slice(0, 6).join(' ; ');
    const more = gaps.length > 6 ? ` ; et ${gaps.length - 6} autres` : '';
    warnings.push(`Cases vides : ${shown}${more}. Pour ces mois, l’application reprend le dernier solde connu du compte.`);
  }

  // Bilans : fusionnés avec ceux déjà enregistrés ; les soldes du fichier remplacent ceux des mêmes comptes.
  const months: MonthRecord[] = [];
  const replacedMonths: MonthKey[] = [];
  const savedAt = today.toISOString();
  for (const month of importedMonths) {
    const imported = balances.get(month);
    if (imported === undefined) {
      continue;
    }
    const existing = data.months.find((record) => record.month === month);
    if (existing === undefined) {
      months.push({ month, balances: imported, savedAt, source: 'import' });
      continue;
    }
    const changed = Object.entries(imported).filter(
      ([id, amount]) => !Object.hasOwn(existing.balances, id) || existing.balances[id] !== amount,
    );
    if (changed.length === 0) {
      continue;
    }
    if (changed.some(([id]) => Object.hasOwn(existing.balances, id))) {
      replacedMonths.push(month);
    }
    months.push({ ...existing, balances: { ...existing.balances, ...imported } });
  }

  const settings =
    people.added.length === 0 ? null : { people: people.all, profile: data.settings?.profile ?? DEFAULT_PROFILE };
  const written = new Map(months.map((record) => [record.month, record]));
  const after = toHousehold({
    settings: settings ?? data.settings,
    accounts: [...data.accounts, ...planned.filter((item) => item.isNew).map((item) => item.account)],
    months: [
      ...data.months.filter((record) => !written.has(record.month)),
      ...months,
    ],
  });
  const totals = netWorthSeries(after).filter((point) => byMonth.has(point.month));

  return {
    settings,
    people: people.mappings,
    accounts: planned,
    months,
    importedMonths,
    replacedMonths,
    totals,
    warnings,
  };
}
