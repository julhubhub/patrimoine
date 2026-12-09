// Lecture et écriture des documents de la base de la page.
// Tout ce qui vient de la base est non fiable (une autre version de la page, ou une autre personne, a pu l'écrire) :
// chaque document est vérifié champ par champ. Un document illisible est ignoré et compté, sans casser l'écran.
// Organisation de la base : docs/DECISIONS.md (« Données dans la base de la page »).
import { parseAnalysisResult } from '../domain/analysis';
import { decodeLook } from '../domain/avatar';
import { isMonthKey } from '../domain/month';
import {
  LIQUIDITY_LEVELS,
  ACCOUNT_TYPES,
  ACTION_RESPONSES,
  CRYPTO_STANCES,
  DEFAULT_PROFILE,
  DRAWDOWN_REACTIONS,
  HORIZON_CHOICES,
  RISK_PROFILES,
  SHARED,
  type Account,
  type AnalysisRecord,
  type AppData,
  type BudgetKind,
  type BudgetLine,
  type Goal,
  type HouseholdSettings,
  type MonthRecord,
  type Person,
  type Profile,
  type SplitRule,
} from '../domain/types';
import { SHOP_SLOTS, shopItem, type Wardrobe, type WornItems } from '../domain/shop';
import { NOTE_MAX_LENGTH, type MonthNote } from '../domain/notes';

/** Les collections de la base. */
export const COLLECTIONS = ['settings', 'accounts', 'months', 'budget', 'goals', 'analyses', 'wardrobe', 'notes'] as const;
export type CollectionName = (typeof COLLECTIONS)[number];

/** Identifiant du seul document de la collection « settings ». */
export const SETTINGS_ID = 'household';

/** Contenu d'un document : un objet JSON. */
export type DocBody = Record<string, unknown>;

/** Les documents bruts de chaque collection : identifiant → contenu. */
export type RawData = Readonly<Record<CollectionName, ReadonlyMap<string, unknown>>>;

/** Longueurs maximales des textes saisis. */
export const TEXT_LIMITS = { name: 80, label: 80, notes: 1000 } as const;

const ID_PATTERN = /^[A-Za-z0-9_\-.~:@+]{1,100}$/;
const DATE_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
/** Au-delà, un montant est forcément une erreur de saisie ou un document abîmé (il serait ignoré à la lecture). */
export const MAX_AMOUNT = 1e10;

export function emptyRaw(): RawData {
  return {
    settings: new Map(),
    accounts: new Map(),
    months: new Map(),
    budget: new Map(),
    goals: new Map(),
    analyses: new Map(),
    wardrobe: new Map(),
    notes: new Map(),
  };
}

/** Vrai si le texte peut servir d'identifiant de document dans la base. */
export function isDocId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value) && value !== '.' && value !== '..';
}

/** Vrai pour une date « AAAA-MM-JJ ». */
export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && DATE_PATTERN.test(value);
}

function isRecord(value: unknown): value is DocBody {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  return text !== '' && text.length <= max ? text : undefined;
}

function readAmount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= MAX_AMOUNT ? value : undefined;
}

function readAmountMap(value: unknown): Record<string, number> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const amounts: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value)) {
    const amount = readAmount(raw);
    if (!isDocId(key) || amount === undefined) {
      return undefined;
    }
    amounts[key] = amount;
  }
  return amounts;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((option) => option === value);
}

// Retire les champs absents : la base n'accepte que du JSON.
function compact(body: Record<string, unknown>): DocBody {
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

// ——— Réglages du foyer ———

function decodePerson(value: unknown): Person | undefined {
  if (!isRecord(value) || !isDocId(value.id)) {
    return undefined;
  }
  const name = readText(value.name, TEXT_LIMITS.name);
  if (name === undefined) {
    return undefined;
  }
  const birthYear = value.birthYear;
  const validYear =
    typeof birthYear === 'number' && Number.isInteger(birthYear) && birthYear >= 1900 && birthYear <= 2100;
  const person: Person = validYear ? { id: value.id, name, birthYear } : { id: value.id, name };
  if (isDocId(value.userId)) {
    person.userId = value.userId;
  }
  const avatar = decodeLook(value.avatar);
  if (avatar !== undefined) {
    person.avatar = avatar;
  }
  return person;
}

function decodeProfile(value: unknown): Profile {
  // Chaque champ abîmé reprend sa valeur par défaut : le profil n'est jamais bloquant.
  if (!isRecord(value)) {
    return DEFAULT_PROFILE;
  }
  const months = value.emergencyMonths;
  return {
    risk: oneOf(value.risk, RISK_PROFILES) ?? DEFAULT_PROFILE.risk,
    emergencyMonths:
      typeof months === 'number' && Number.isFinite(months) && months >= 0 && months <= 24
        ? months
        : DEFAULT_PROFILE.emergencyMonths,
    notes: typeof value.notes === 'string' ? value.notes.slice(0, TEXT_LIMITS.notes) : '',
    ...(HORIZON_CHOICES.some((years) => years === value.horizonYears) ? { horizonYears: value.horizonYears as number } : {}),
    ...optional('drawdown', oneOf(value.drawdown, DRAWDOWN_REACTIONS)),
    ...optional('crypto', oneOf(value.crypto, CRYPTO_STANCES)),
  };
}

/** { [key]: value }, ou rien si la valeur est absente. */
function optional<K extends string, T>(key: K, value: T | undefined): Partial<Record<K, T>> {
  return value === undefined ? {} : ({ [key]: value } as Record<K, T>);
}

export function decodeSettings(body: unknown): HouseholdSettings | null {
  if (!isRecord(body) || !Array.isArray(body.people)) {
    return null;
  }
  const people = body.people.map(decodePerson);
  const valid = people.filter((person): person is Person => person !== undefined);
  // Personne illisible ou en double : les comptes ne sauraient plus à qui ils appartiennent.
  if (valid.length === 0 || valid.length !== people.length || new Set(valid.map((p) => p.id)).size !== valid.length) {
    return null;
  }
  const settings: HouseholdSettings = { people: valid, profile: decodeProfile(body.profile) };
  if (typeof body.gameStart === 'string' && isMonthKey(body.gameStart)) {
    settings.gameStart = body.gameStart;
  }
  const caps = decodeYearCaps(body.yearCaps, new Set(valid.map((person) => person.id)));
  if (caps !== undefined) {
    settings.yearCaps = caps;
  }
  return settings;
}

/** Caps de l'année : une entrée abîmée (année, personne inconnue, montant) est simplement ignorée. */
function decodeYearCaps(value: unknown, personIds: ReadonlySet<string>): Record<string, Record<string, number>> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const result: Record<string, Record<string, number>> = {};
  for (const [year, byPerson] of Object.entries(value)) {
    if (!/^\d{4}$/.test(year) || !isRecord(byPerson)) {
      continue;
    }
    const kept: Record<string, number> = {};
    for (const [personId, amount] of Object.entries(byPerson)) {
      if (personIds.has(personId) && typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 && amount <= 10_000_000) {
        kept[personId] = amount;
      }
    }
    if (Object.keys(kept).length > 0) {
      result[year] = kept;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export function encodeSettings(settings: HouseholdSettings): DocBody {
  return {
    people: settings.people.map((person) =>
      compact({
        id: person.id,
        name: person.name,
        birthYear: person.birthYear,
        userId: person.userId,
        avatar: person.avatar === undefined ? undefined : { ...person.avatar },
      }),
    ),
    profile: compact({ ...settings.profile }),
    ...(settings.gameStart === undefined ? {} : { gameStart: settings.gameStart }),
    ...(settings.yearCaps === undefined ? {} : { yearCaps: structuredClone(settings.yearCaps) }),
  };
}

// ——— Comptes ———

export function decodeAccount(id: string, body: unknown): Account | null {
  if (!isDocId(id) || !isRecord(body)) {
    return null;
  }
  const name = readText(body.name, TEXT_LIMITS.name);
  const type = oneOf(body.type, ACCOUNT_TYPES);
  if (name === undefined || type === undefined || !isDocId(body.ownerId)) {
    return null;
  }
  const account: Account = { id, name, type, ownerId: body.ownerId };
  const institution = readText(body.institution, TEXT_LIMITS.name);
  if (institution !== undefined) {
    account.institution = institution;
  }
  if (isDateKey(body.lockedUntil)) {
    account.lockedUntil = body.lockedUntil;
  }
  const liquidity = oneOf(body.liquidity, LIQUIDITY_LEVELS);
  if (liquidity !== undefined) {
    account.liquidity = liquidity;
  }
  if (typeof body.closedFrom === 'string' && isMonthKey(body.closedFrom)) {
    account.closedFrom = body.closedFrom;
  }
  const monthly = readAmount(body.monthlyContribution);
  if (monthly !== undefined && monthly > 0) {
    account.monthlyContribution = monthly;
  }
  if (body.employerStock === true) {
    account.employerStock = true;
  }
  return account;
}

export function encodeAccount(account: Account): DocBody {
  return compact({
    name: account.name,
    type: account.type,
    ownerId: account.ownerId,
    institution: account.institution,
    lockedUntil: account.lockedUntil,
    liquidity: account.liquidity,
    closedFrom: account.closedFrom,
    monthlyContribution: account.monthlyContribution,
    employerStock: account.employerStock === true ? true : undefined,
  });
}

// ——— Bilans mensuels ———

export function decodeMonth(id: string, body: unknown): MonthRecord | null {
  if (!isMonthKey(id) || !isRecord(body)) {
    return null;
  }
  const balances = readAmountMap(body.balances);
  if (balances === undefined) {
    return null;
  }
  const record: MonthRecord = {
    month: id,
    balances,
    savedAt: typeof body.savedAt === 'string' ? body.savedAt : '',
    source: body.source === 'import' ? 'import' : 'checkin',
  };
  const contributions = readAmountMap(body.contributions);
  if (contributions !== undefined) {
    record.contributions = contributions;
  }
  const done = readDoneMap(body.done);
  if (done !== undefined) {
    record.done = done;
  }
  return record;
}

// Qui a validé sa partie du bilan : identifiant de personne → date ISO. Une liste abîmée est ignorée en entier.
function readDoneMap(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const done: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!isDocId(key) || typeof raw !== 'string' || raw.length > 40 || Number.isNaN(Date.parse(raw))) {
      return undefined;
    }
    done[key] = raw;
  }
  return done;
}

export function encodeMonth(record: MonthRecord): DocBody {
  return compact({
    balances: { ...record.balances },
    contributions: record.contributions === undefined ? undefined : { ...record.contributions },
    done: record.done === undefined ? undefined : { ...record.done },
    savedAt: record.savedAt,
    source: record.source,
  });
}

// ——— Budget ———

const BUDGET_KINDS: readonly BudgetKind[] = ['income', 'expense', 'saving'];
const SPLIT_RULES: readonly SplitRule[] = ['income', 'equal', 'custom'];

export function decodeBudgetLine(id: string, body: unknown): BudgetLine | null {
  if (!isDocId(id) || !isRecord(body)) {
    return null;
  }
  const kind = oneOf(body.kind, BUDGET_KINDS);
  const label = readText(body.label, TEXT_LIMITS.label);
  const amount = readAmount(body.amount);
  const owner = body.owner === SHARED ? SHARED : isDocId(body.owner) ? body.owner : undefined;
  if (kind === undefined || label === undefined || amount === undefined || amount < 0 || owner === undefined) {
    return null;
  }
  const share = body.firstShare;
  return {
    id,
    kind,
    label,
    amount,
    owner,
    split: oneOf(body.split, SPLIT_RULES) ?? 'equal',
    firstShare: typeof share === 'number' && share >= 0 && share <= 1 ? share : 0.5,
  };
}

export function encodeBudgetLine(line: BudgetLine): DocBody {
  return {
    kind: line.kind,
    label: line.label,
    amount: line.amount,
    owner: line.owner,
    split: line.split,
    firstShare: line.firstShare,
  };
}

// ——— Objectifs ———

export function decodeGoal(id: string, body: unknown): Goal | null {
  if (!isDocId(id) || !isRecord(body)) {
    return null;
  }
  const name = readText(body.name, TEXT_LIMITS.name);
  const target = readAmount(body.target);
  const targetMonth = typeof body.targetMonth === 'string' && isMonthKey(body.targetMonth) ? body.targetMonth : null;
  if (name === undefined || target === undefined || target <= 0 || targetMonth === null) {
    return null;
  }
  const rate = body.annualRate;
  return {
    id,
    name,
    target,
    targetMonth,
    accountIds: Array.isArray(body.accountIds) ? body.accountIds.filter(isDocId) : [],
    startAmount: Math.max(readAmount(body.startAmount) ?? 0, 0),
    monthly: Math.max(readAmount(body.monthly) ?? 0, 0),
    // Rendement supposé entre -50 % et +50 % par an : au-delà, c'est une erreur.
    annualRate: typeof rate === 'number' && Number.isFinite(rate) && Math.abs(rate) <= 0.5 ? rate : 0,
  };
}

export function encodeGoal(goal: Goal): DocBody {
  return {
    name: goal.name,
    target: goal.target,
    targetMonth: goal.targetMonth,
    accountIds: [...goal.accountIds],
    startAmount: goal.startAmount,
    monthly: goal.monthly,
    annualRate: goal.annualRate,
  };
}

// ——— Analyses de Claude ———

export function decodeAnalysis(id: string, body: unknown): AnalysisRecord | null {
  if (!isMonthKey(id) || !isRecord(body)) {
    return null;
  }
  const result = parseAnalysisResult(body.result);
  if (result === null) {
    return null;
  }
  const createdAt = typeof body.createdAt === 'string' ? body.createdAt : '';
  const responses = decodeResponses(body.responses, result.actions.length);
  return responses === undefined ? { month: id, createdAt, result } : { month: id, createdAt, result, responses };
}

/** Réponses aux priorités : une par priorité au plus ; une réponse inconnue devient « pas de réponse ». */
function decodeResponses(value: unknown, count: number): AnalysisRecord['responses'] {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const responses = value.slice(0, count).map((item) => oneOf(item, ACTION_RESPONSES) ?? null);
  return responses.some((response) => response !== null) ? responses : undefined;
}

export function encodeAnalysis(record: AnalysisRecord): DocBody {
  return compact({
    createdAt: record.createdAt,
    result: JSON.parse(JSON.stringify(record.result)) as unknown,
    responses: record.responses === undefined ? undefined : [...record.responses],
  });
}

// ——— Ensemble ———

export interface DecodedData {
  data: AppData;
  /** Nombre de documents illisibles, ignorés. */
  ignored: number;
}

// ——— Garde-robes (boutique de l'avatar) ———

/** Une garde-robe : l'identifiant du document est celui de la personne. Les objets inconnus sont ignorés. */
export function decodeWardrobe(id: string, body: unknown): Wardrobe | null {
  if (!isDocId(id) || !isRecord(body)) {
    return null;
  }
  const owned = Array.isArray(body.owned)
    ? [...new Set(body.owned.filter((value): value is string => typeof value === 'string' && shopItem(value) !== undefined))]
    : [];
  const worn: WornItems = {};
  if (isRecord(body.worn)) {
    for (const slot of SHOP_SLOTS) {
      const value = body.worn[slot];
      if (typeof value === 'string' && shopItem(value)?.slot === slot) {
        worn[slot] = value;
      }
    }
  }
  return { personId: id, owned, worn };
}

export function encodeWardrobe(wardrobe: Wardrobe): DocBody {
  return { owned: [...wardrobe.owned], worn: { ...wardrobe.worn } };
}

// ——— Explications des baisses ———

/** Une explication : l'identifiant du document est le mois. Texte vide ou auteur illisible : ignorée. */
export function decodeNote(id: string, body: unknown): MonthNote | null {
  if (!isMonthKey(id) || !isRecord(body) || typeof body.text !== 'string' || !isDocId(body.authorId)) {
    return null;
  }
  const text = body.text.trim().slice(0, NOTE_MAX_LENGTH);
  if (text === '') {
    return null;
  }
  return { month: id, text, authorId: body.authorId, savedAt: typeof body.savedAt === 'string' ? body.savedAt : '' };
}

export function encodeNote(note: MonthNote): DocBody {
  return { text: note.text, authorId: note.authorId, savedAt: note.savedAt };
}

function decodeAll<T>(docs: ReadonlyMap<string, unknown>, decode: (id: string, body: unknown) => T | null) {
  const items: T[] = [];
  let ignored = 0;
  for (const [id, body] of docs) {
    const item = decode(id, body);
    if (item === null) {
      ignored += 1;
    } else {
      items.push(item);
    }
  }
  return { items, ignored };
}

/** Transforme les documents bruts en données de l'application, en écartant ce qui est illisible. */
export function decodeAppData(raw: RawData): DecodedData {
  let ignored = 0;
  let settings: HouseholdSettings | null = null;
  for (const [id, body] of raw.settings) {
    const decoded = id === SETTINGS_ID ? decodeSettings(body) : null;
    if (decoded === null) {
      ignored += 1;
    } else {
      settings = decoded;
    }
  }
  const accounts = decodeAll(raw.accounts, decodeAccount);
  const months = decodeAll(raw.months, decodeMonth);
  const budget = decodeAll(raw.budget, decodeBudgetLine);
  const goals = decodeAll(raw.goals, decodeGoal);
  const analyses = decodeAll(raw.analyses, decodeAnalysis);
  const wardrobes = decodeAll(raw.wardrobe, decodeWardrobe);
  const notes = decodeAll(raw.notes, decodeNote);
  ignored +=
    accounts.ignored + months.ignored + budget.ignored + goals.ignored + analyses.ignored + wardrobes.ignored + notes.ignored;
  return {
    data: {
      settings,
      accounts: accounts.items,
      months: months.items.sort((a, b) => (a.month < b.month ? -1 : 1)),
      budget: budget.items,
      goals: goals.items,
      analyses: analyses.items.sort((a, b) => (a.month < b.month ? -1 : 1)),
      wardrobes: wardrobes.items,
      notes: notes.items.sort((a, b) => (a.month < b.month ? -1 : 1)),
    },
    ignored,
  };
}

/** L'inverse : les documents à écrire pour enregistrer ces données (données de démonstration, tests). */
export function encodeAppData(data: AppData): RawData {
  return {
    settings: new Map(data.settings === null ? [] : [[SETTINGS_ID, encodeSettings(data.settings)]]),
    accounts: new Map(data.accounts.map((account) => [account.id, encodeAccount(account)])),
    months: new Map(data.months.map((record) => [record.month, encodeMonth(record)])),
    budget: new Map(data.budget.map((line) => [line.id, encodeBudgetLine(line)])),
    goals: new Map(data.goals.map((goal) => [goal.id, encodeGoal(goal)])),
    analyses: new Map(data.analyses.map((record) => [record.month, encodeAnalysis(record)])),
    wardrobe: new Map((data.wardrobes ?? []).map((wardrobe) => [wardrobe.personId, encodeWardrobe(wardrobe)])),
    notes: new Map((data.notes ?? []).map((note) => [note.month, encodeNote(note)])),
  };
}
