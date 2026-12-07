// Lecture de l'historique d'un classeur : une ligne par compte, une colonne « Capital <mois> <année> » par mois.
// On suit la forme de notre fichier Excel en acceptant ses variantes : majuscules, accents, mois abrégés ou mal
// orthographiés (« Avrill »), colonnes dans un autre ordre. Les autres colonnes (variations, croissance) sont ignorées.
import { parseAmountInput } from '../domain/money';
import type { MonthKey } from '../domain/month';
import type { AccountType } from '../domain/types';
import type { CellValue, Sheet } from './xlsx';
import { ImportError } from './zip';

export const NO_HISTORY =
  'Aucun historique trouvé dans ce classeur : il faut une ligne de titres avec des colonnes comme « Capital mars 2025 ».';

export const NO_NAME_COLUMN =
  'Colonne des comptes introuvable : la ligne de titres doit contenir « Descriptif » ou « Compte », à gauche des soldes.';

/** Une colonne de soldes, comme « Capital mars 2025 ». */
export interface HistoryColumn {
  /** Position dans la feuille (0 = colonne A). */
  index: number;
  /** Titre tel qu'il est écrit dans le fichier. */
  label: string;
  /** Mois nommé dans le titre. */
  labelMonth: MonthKey;
}

/** Un compte du fichier et ses soldes. */
export interface HistoryRow {
  /** Clé stable (titulaire, établissement et nom simplifiés) : la même à chaque import du même fichier. */
  key: string;
  /** Numéro de la ligne dans la feuille, pour les messages. */
  line: number;
  /** Titulaire tel qu'il est écrit ; null si la case est vide (compte partagé, comme une caution). */
  ownerName: string | null;
  institution: string | null;
  name: string;
  /** Versement mensuel indiqué ; null s'il est vide ou nul. */
  monthly: number | null;
  /** Solde par colonne (position de la colonne → euros). */
  values: Map<number, number>;
  /** Famille devinée d'après le nom et l'établissement. */
  type: AccountType;
  /** Vrai si le compte contient surtout des actions de l'employeur. */
  employerStock: boolean;
  /** Date de déblocage notée dans une autre feuille (AAAA-MM-JJ), ou null. */
  lockedUntil: string | null;
}

export interface ParsedHistory {
  sheetName: string;
  /** Colonnes de soldes, dans l'ordre de la feuille. */
  columns: HistoryColumn[];
  rows: HistoryRow[];
  /** Titulaires distincts, dans l'ordre du fichier. */
  ownerNames: string[];
  /** Ce qui a été ignoré, à montrer avant l'import. */
  warnings: string[];
}

/** Simplifie un texte pour le comparer : sans accents ni apostrophes, en minuscules, espaces réduits. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const MONTH_NAMES = [
  'janvier',
  'fevrier',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'aout',
  'septembre',
  'octobre',
  'novembre',
  'decembre',
];

const HEADER_PATTERN = /^(?:(?:capital|solde)\s+)?([a-z]+)\.?\s+(\d{4})$/;

/**
 * Mois d'un titre de colonne : « Capital mars 2025 », « Capital Avrill 2025 », « sept. 2025 » → « 2025-09 ».
 * Le mot peut être abrégé (« janv ») ou avoir une ou deux lettres de trop, à condition de ne désigner qu'un mois.
 */
export function monthFromHeader(label: string): MonthKey | null {
  const match = HEADER_PATTERN.exec(normalizeText(label));
  if (match === null) {
    return null;
  }
  const [, word = '', yearText = ''] = match;
  const year = Number(yearText);
  const candidates =
    word.length < 3
      ? []
      : MONTH_NAMES.flatMap((name, index) =>
          name.startsWith(word) || (word.startsWith(name) && word.length <= name.length + 2) ? [index + 1] : [],
        );
  const [month] = candidates;
  if (candidates.length !== 1 || month === undefined || year < 1990 || year > 2100) {
    return null;
  }
  return `${yearText}-${String(month).padStart(2, '0')}`;
}

// Règles appliquées dans l'ordre au nom du compte suivi de son établissement (simplifiés). La première gagne.
const TYPE_RULES: readonly { pattern: RegExp; type: AccountType; employerStock?: true }[] = [
  { pattern: /\bpea\b/, type: 'pea' },
  { pattern: /\bper(co|col|in|ob)?\b|retraite/, type: 'retirement' },
  { pattern: /shareplan|share plan|actionnariat/, type: 'employee_savings', employerStock: true },
  { pattern: /\bpee\b|epargne salariale/, type: 'employee_savings' },
  { pattern: /assurance.?vie|epargne vie|\bcarac\b/, type: 'life_insurance' },
  { pattern: /crypto|bitcoin/, type: 'crypto' },
  { pattern: /comptes?.?titres?|\bcto\b/, type: 'stock_account' },
  { pattern: /\bpel\b|\bcel\b|epargne logement/, type: 'home_savings' },
  { pattern: /livret|\bldds?\b|\blep\b|compte epargne/, type: 'savings' },
  { pattern: /cheque|courant|\bcash\b/, type: 'current' },
];

/** Famille probable d'un compte d'après son nom et son établissement (« Autre » si rien ne correspond). */
export function inferAccountType(
  name: string,
  institution: string | null,
): { type: AccountType; employerStock: boolean } {
  const text = normalizeText(`${name} ${institution ?? ''}`);
  const rule = TYPE_RULES.find((candidate) => candidate.pattern.test(text));
  return { type: rule?.type ?? 'other', employerStock: rule?.employerStock === true };
}

/** Lignes de titres cherchées en haut de chaque feuille. */
const HEADER_SEARCH_ROWS = 30;
/** Au-delà d'un milliard d'euros, la case contient autre chose qu'un solde (un numéro de compte, par exemple). */
const MAX_AMOUNT = 1e9;

const COLUMN_ROLES = [
  ['owner', /^(personne|titulaire|proprietaire|qui)\b/],
  ['institution', /^(organisme|banque|etablissement|courtier|assureur)\b/],
  ['name', /^(descriptif|description|compte|intitule|libelle|placement|produit|nom)\b/],
  ['monthly', /^versement/],
] as const;

type ColumnRole = (typeof COLUMN_ROLES)[number][0];

function textOf(cell: CellValue | undefined): string {
  if (typeof cell === 'number') {
    return String(cell);
  }
  return (cell ?? '').trim();
}

/** Montant d'une case : un nombre, ou un texte comme « 1 234,56 € ». Null si la case ne contient pas de chiffre. */
function amountOf(cell: CellValue | undefined): number | 'invalid' | null {
  if (typeof cell === 'number') {
    return Number.isFinite(cell) && Math.abs(cell) <= MAX_AMOUNT ? Math.round(cell * 100) / 100 : 'invalid';
  }
  if (cell === null || cell === undefined || !/\d/.test(cell)) {
    // Case vide, ou « - », « n/a »… : pas de solde ce mois-là.
    return null;
  }
  const amount = parseAmountInput(cell);
  return amount === null || Math.abs(amount) > MAX_AMOUNT ? 'invalid' : amount;
}

const DATE_IN_TEXT = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/;

function dateFromText(text: string): string | null {
  const match = DATE_IN_TEXT.exec(text);
  if (match === null) {
    return null;
  }
  const [, day = '', month = '', year = ''] = match;
  if (Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > 31) {
    return null;
  }
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

/**
 * Dates de déblocage notées dans les autres feuilles, sur une ligne comme « Blocage | jusqu'au 01/07/2030 ».
 * Clé : nom de la feuille simplifié ; elle s'applique au compte du même nom (feuille « Shareplan » → compte « Shareplan »).
 */
function lockDatesBySheet(sheets: readonly Sheet[], historySheet: Sheet): Map<string, string> {
  const dates = new Map<string, string>();
  for (const sheet of sheets) {
    if (sheet === historySheet) {
      continue;
    }
    for (const row of sheet.rows) {
      const start = row.findIndex((cell) => typeof cell === 'string' && /bloc|bloqu/.test(normalizeText(cell)));
      const date = start < 0 ? null : (row.slice(start, start + 3).map((cell) => dateFromText(textOf(cell))).find(Boolean) ?? null);
      if (date !== null && !dates.has(normalizeText(sheet.name))) {
        dates.set(normalizeText(sheet.name), date);
      }
    }
  }
  return dates;
}

/** La ligne de titres qui compte le plus de colonnes de soldes, toutes feuilles confondues. */
function findHeader(sheets: readonly Sheet[]): { sheet: Sheet; row: number; columns: HistoryColumn[] } | null {
  let best: { sheet: Sheet; row: number; columns: HistoryColumn[] } | null = null;
  for (const sheet of sheets) {
    for (const [row, cells] of sheet.rows.slice(0, HEADER_SEARCH_ROWS).entries()) {
      const columns: HistoryColumn[] = [];
      for (const [index, cell] of cells.entries()) {
        const labelMonth = typeof cell === 'string' ? monthFromHeader(cell) : null;
        if (typeof cell === 'string' && labelMonth !== null) {
          columns.push({ index, label: cell.trim(), labelMonth });
        }
      }
      if (columns.length >= 2 && (best === null || columns.length > best.columns.length)) {
        best = { sheet, row, columns };
      }
    }
  }
  return best;
}

/** Rôle des colonnes fixes (titulaire, établissement, nom du compte, versement), d'après leur titre. */
function findRoles(header: readonly CellValue[], columns: readonly HistoryColumn[]): Partial<Record<ColumnRole, number>> {
  const monthColumns = new Set(columns.map((column) => column.index));
  const roles: Partial<Record<ColumnRole, number>> = {};
  for (const [index, cell] of header.entries()) {
    if (monthColumns.has(index) || typeof cell !== 'string') {
      continue;
    }
    const text = normalizeText(cell);
    const role = COLUMN_ROLES.find(([name, pattern]) => roles[name] === undefined && pattern.test(text));
    if (role !== undefined) {
      roles[role[0]] = index;
    }
  }
  if (roles.name === undefined) {
    // Sans titre reconnu : la première colonne libre à gauche des soldes.
    const firstMonth = Math.min(...monthColumns);
    const taken = new Set(Object.values(roles));
    for (let index = 0; index < firstMonth; index += 1) {
      if (!taken.has(index)) {
        roles.name = index;
        break;
      }
    }
  }
  return roles;
}

/** Repère l'historique des soldes dans les feuilles du classeur. */
export function parseHistory(sheets: readonly Sheet[]): ParsedHistory {
  const header = findHeader(sheets);
  if (header === null) {
    throw new ImportError(NO_HISTORY);
  }
  const { sheet, columns } = header;
  const roles = findRoles(sheet.rows[header.row] ?? [], columns);
  const nameColumn = roles.name;
  if (nameColumn === undefined) {
    throw new ImportError(NO_NAME_COLUMN);
  }
  const lockDates = lockDatesBySheet(sheets, sheet);
  const warnings: string[] = [];
  const rows: HistoryRow[] = [];
  const keys = new Set<string>();
  const ownerNames = new Map<string, string>();

  for (const [offset, cells] of sheet.rows.slice(header.row + 1).entries()) {
    const line = header.row + offset + 2;
    const name = textOf(cells[nameColumn]).slice(0, 80);
    const ownerName = roles.owner === undefined ? '' : textOf(cells[roles.owner]).slice(0, 80);
    const institution = roles.institution === undefined ? '' : textOf(cells[roles.institution]).slice(0, 80);
    // Ligne de total (« Total », « Sous-total Alex »…) : l'application fait ses propres totaux.
    if (/\btotal\b/.test(normalizeText(name)) || /\btotal\b/.test(normalizeText(ownerName))) {
      continue;
    }
    const values = new Map<number, number>();
    const unreadable: string[] = [];
    for (const column of columns) {
      const amount = amountOf(cells[column.index]);
      if (amount === 'invalid') {
        unreadable.push(`« ${column.label} »`);
      } else if (amount !== null) {
        values.set(column.index, amount);
      }
    }
    if (name === '') {
      if (values.size > 0) {
        warnings.push(`Ligne ${line} ignorée : des soldes, mais pas de nom de compte.`);
      }
      continue;
    }
    if (unreadable.length > 0) {
      warnings.push(`« ${name} » (ligne ${line}) : montant illisible dans ${unreadable.join(', ')}, case ignorée.`);
    }
    if (values.size === 0) {
      warnings.push(`« ${name} » (ligne ${line}) ignoré : aucun solde.`);
      continue;
    }
    const baseKey = normalizeText(`${ownerName}|${institution}|${name}`);
    let key = baseKey;
    for (let copy = 2; keys.has(key); copy += 1) {
      key = `${baseKey}#${copy}`;
    }
    keys.add(key);
    if (ownerName !== '' && !ownerNames.has(normalizeText(ownerName))) {
      ownerNames.set(normalizeText(ownerName), ownerName);
    }
    const monthly = roles.monthly === undefined ? null : amountOf(cells[roles.monthly]);
    rows.push({
      key,
      line,
      ownerName: ownerName === '' ? null : ownerName,
      institution: institution === '' ? null : institution,
      name,
      monthly: typeof monthly === 'number' && monthly > 0 ? monthly : null,
      values,
      ...inferAccountType(name, institution === '' ? null : institution),
      lockedUntil: lockDates.get(normalizeText(name)) ?? null,
    });
  }
  if (rows.length === 0) {
    throw new ImportError(`Aucun compte avec des soldes dans la feuille « ${sheet.name} ».`);
  }
  return { sheetName: sheet.name, columns, rows, ownerNames: [...ownerNames.values()], warnings };
}
