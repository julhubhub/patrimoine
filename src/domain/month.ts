// Outils pour manipuler les mois au format « AAAA-MM » (ex. « 2025-01 » pour janvier 2025).

/** Un mois au format « AAAA-MM ». Ce format se trie correctement par ordre alphabétique. */
export type MonthKey = string;

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Vrai si le texte est un mois valide au format « AAAA-MM ». */
export function isMonthKey(value: string): boolean {
  return MONTH_PATTERN.test(value);
}

// Numéro du mois depuis l'an 0 : ajouter des mois devient une simple addition.
function toIndex(month: MonthKey): number {
  const match = MONTH_PATTERN.exec(month);
  if (!match) {
    throw new RangeError(`Mois invalide : « ${month} » (format attendu : AAAA-MM)`);
  }
  return Number(match[1]) * 12 + Number(match[2]) - 1;
}

function fromIndex(index: number): MonthKey {
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

/** Ajoute un nombre entier de mois (ou en retire, s'il est négatif). */
export function addMonths(month: MonthKey, count: number): MonthKey {
  if (!Number.isInteger(count)) {
    throw new RangeError(`Nombre de mois invalide : ${count}`);
  }
  return fromIndex(toIndex(month) + count);
}

/** Nombre de mois de « from » à « to », négatif si « to » est avant (ex. de 2026-11 à 2027-06 : 7). */
export function monthsBetween(from: MonthKey, to: MonthKey): number {
  return toIndex(to) - toIndex(from);
}

/** Une durée en toutes lettres : « 7 mois », « 1 an », « 4 ans et 1 mois ». */
export function formatDuration(months: number): string {
  if (!Number.isInteger(months) || months < 0) {
    throw new RangeError(`Durée invalide : ${months}`);
  }
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) {
    return `${rest} mois`;
  }
  const yearText = years === 1 ? '1 an' : `${years} ans`;
  return rest === 0 ? yearText : `${yearText} et ${rest} mois`;
}

/** Tous les mois de « start » à « end » inclus ; liste vide si « end » est avant « start ». */
export function monthRange(start: MonthKey, end: MonthKey): MonthKey[] {
  const last = toIndex(end);
  const months: MonthKey[] = [];
  for (let index = toIndex(start); index <= last; index += 1) {
    months.push(fromIndex(index));
  }
  return months;
}

// Premier jour du mois, en temps universel pour ne pas dépendre du fuseau horaire.
function toDate(month: MonthKey): Date {
  const index = toIndex(month);
  return new Date(Date.UTC(Math.floor(index / 12), index % 12, 1));
}

const longMonthFormatter = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortMonthFormatter = new Intl.DateTimeFormat('fr-FR', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
});

const monthNameFormatter = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' });

/** « 2025-01 » → « janvier 2025 ». */
export function formatMonthLong(month: MonthKey): string {
  return longMonthFormatter.format(toDate(month));
}

/**
 * Période d'une variation depuis le bilan précédent : « en un mois » s'il s'agit du mois d'avant,
 * sinon « depuis fin septembre 2026 » (un ou plusieurs mois n'ont pas de bilan entre les deux).
 */
export function sinceText(previous: MonthKey, month: MonthKey): string {
  return previous === addMonths(month, -1) ? 'en un mois' : `depuis fin ${formatMonthLong(previous)}`;
}

/** « 2025-01 » → « janvier » (quand l'année est claire, dans une liste de mois proches). */
export function formatMonthName(month: MonthKey): string {
  return monthNameFormatter.format(toDate(month));
}

/** « 2025-01 » → « janv. 25 » (pour les axes des graphiques). */
export function formatMonthShort(month: MonthKey): string {
  return shortMonthFormatter.format(toDate(month));
}

/** Le mois d'une date, à l'heure locale (ex. 6 décembre 2026 → « 2026-12 »). */
export function monthOf(date: Date): MonthKey {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
