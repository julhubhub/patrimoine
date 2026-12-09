// « Expliquer une baisse » : quand le patrimoine du foyer baisse d'un bilan à l'autre, le couple peut écrire
// en quelques mots ce qui s'est passé. La note est enregistrée (une par mois) et transmise à l'avis de Claude.
import { toHousehold } from './household';
import type { MonthKey } from './month';
import { netWorthSeries, previousRecordedMonth } from './networth';
import type { AppData } from './types';

/** L'explication d'un mois, écrite par une personne du foyer. */
export interface MonthNote {
  month: MonthKey;
  text: string;
  /** Identifiant de la personne qui l'a écrite (c'est elle qui gagne l'XP). */
  authorId: string;
  savedAt: string;
}

/** Longueur maximale d'une explication : quelques phrases suffisent. */
export const NOTE_MAX_LENGTH = 500;

/** Une baisse est comptée à partir de 1 € (les écarts d'arrondi ne déclenchent rien). */
const DROP_THRESHOLD = -1;

/** La baisse du patrimoine du foyer entre le bilan précédent et ce mois-ci. */
export interface MonthDrop {
  month: MonthKey;
  /** Mois du bilan précédent. */
  since: MonthKey;
  /** Variation du patrimoine total, négative. */
  change: number;
}

/** La baisse du mois, ou null si ce mois n'a pas de bilan, pas de bilan avant lui, ou si le patrimoine n'a pas baissé. */
export function monthDrop(data: AppData, month: MonthKey): MonthDrop | null {
  if (!data.months.some((record) => record.month === month)) {
    return null;
  }
  const household = toHousehold(data);
  const since = previousRecordedMonth(household, month);
  if (since === null) {
    return null;
  }
  const series = netWorthSeries(household);
  const now = series.find((point) => point.month === month);
  const before = series.find((point) => point.month === since);
  if (now === undefined || before === undefined) {
    return null;
  }
  const change = now.total - before.total;
  return change <= DROP_THRESHOLD ? { month, since, change } : null;
}

/** La note d'un mois, s'il y en a une. */
export function noteOf(data: AppData, month: MonthKey): MonthNote | undefined {
  return data.notes?.find((note) => note.month === month);
}

/** Lecture du texte saisi : espaces retirés aux bords, vide ou trop long refusé. */
export function readNoteText(text: string): { text: string } | { error: string } {
  const trimmed = text.trim();
  if (trimmed === '') {
    return { error: 'Écrivez quelques mots, par exemple « achat de la voiture ».' };
  }
  if (trimmed.length > NOTE_MAX_LENGTH) {
    return { error: `${NOTE_MAX_LENGTH} caractères au plus (${trimmed.length} pour l’instant).` };
  }
  return { text: trimmed };
}
