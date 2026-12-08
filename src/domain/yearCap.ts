// Le Cap de l'année : une visée réaliste, mois par mois, à côté du grand cap des 2 M€.
// On compare l'argent mis de côté depuis janvier (votre effort, jamais l'effet des marchés) au rythme prévu :
// un douzième du cap par mois. Rien n'est stocké, sauf le cap quand il est choisi à la main.
// Décision : docs/DECISIONS.md (« Le Cap de l'année remplace le fantôme »).
import { monthBreakdown } from './checkin';
import type { MonthKey } from './month';
import type { AppData } from './types';

/** XP du cap tenu, gagnée au bilan de décembre. */
export const CAP_XP = 500;

/** Un point du suivi : l'épargne cumulée depuis janvier, à un bilan, et ce que prévoyait le rythme. */
export interface CapPoint {
  month: MonthKey;
  saved: number;
  expected: number;
}

export interface YearCap {
  year: number;
  /** Montant visé pour l'année, en euros (0 = pas de cap). */
  goal: number;
  /** Vrai si le cap a été choisi à la main (sinon : épargne prévue × 12). */
  custom: boolean;
  /** Épargne cumulée au dernier bilan de l'année. */
  saved: number;
  /** Ce que prévoyait le rythme au même moment. */
  expected: number;
  /** Dernier bilan de l'année ; null s'il n'y en a pas encore. */
  through: MonthKey | null;
  /** Premier mois de l'avance actuelle, sans interruption jusqu'au dernier bilan ; null si en retard. */
  aheadSince: MonthKey | null;
  points: CapPoint[];
  /** Bilans de l'année dont l'épargne n'a pas pu être séparée des marchés (comptés pour 0). */
  unknown: number;
}

/** Le cap visé : celui choisi à la main pour cette année, sinon l'épargne prévue par mois × 12. */
export function capGoal(data: AppData, personId: string, year: number, plan: number): { goal: number; custom: boolean } {
  const chosen = data.settings?.yearCaps?.[String(year)]?.[personId];
  return chosen === undefined ? { goal: Math.max(0, plan) * 12, custom: false } : { goal: chosen, custom: true };
}

/** Une petite marge pour que les arrondis au centime ne fassent pas basculer « à l'heure » en « en retard ». */
const TOLERANCE = 0.005;

/** Le Cap de l'année d'une personne. `plan` : son épargne prévue par mois. */
export function yearCapOf(data: AppData, personId: string, year: number, plan: number): YearCap {
  const { goal, custom } = capGoal(data, personId, year, plan);
  const accounts = data.accounts.filter((account) => account.ownerId === personId);
  const prefix = `${year}-`;
  const months = data.months
    .map((record) => record.month)
    .filter((month) => month.startsWith(prefix))
    .sort();
  const points: CapPoint[] = [];
  let saved = 0;
  let unknown = 0;
  for (const month of months) {
    const value = monthBreakdown(accounts, data.months, month).saved;
    if (value === null) {
      unknown += 1;
    } else {
      saved += value;
    }
    points.push({ month, saved, expected: (goal * Number(month.slice(5))) / 12 });
  }

  let aheadSince: MonthKey | null = null;
  for (const point of points) {
    if (goal > 0 && point.saved >= point.expected - TOLERANCE) {
      aheadSince = aheadSince ?? point.month;
    } else {
      aheadSince = null;
    }
  }
  const last = points.at(-1);
  return {
    year,
    goal,
    custom,
    saved,
    expected: last?.expected ?? 0,
    through: last?.month ?? null,
    aheadSince,
    points,
    unknown,
  };
}

/** Vrai si le cap est tenu : un cap fixé et atteint. */
export function capReached(cap: YearCap): boolean {
  return cap.goal > 0 && cap.saved >= cap.goal - TOLERANCE;
}

/** Vrai si le bonus du cap compte cette année : l'année entière est dans le jeu. */
export function capCounts(gameStart: MonthKey | undefined, year: number): boolean {
  return gameStart === undefined || gameStart <= `${year}-01`;
}

/** Les caps de plusieurs personnes additionnés : le cap du foyer. */
export function sumCaps(caps: readonly YearCap[]): { goal: number; saved: number; expected: number } {
  return caps.reduce(
    (total, cap) => ({
      goal: total.goal + cap.goal,
      saved: total.saved + cap.saved,
      expected: total.expected + cap.expected,
    }),
    { goal: 0, saved: 0, expected: 0 },
  );
}

/** Choisir (montant) ou effacer (null) le cap d'une personne pour une année : les réglages à enregistrer. */
export function withYearCap<T extends { yearCaps?: Record<string, Record<string, number>> }>(
  settings: T,
  year: number,
  personId: string,
  amount: number | null,
): T {
  const caps = structuredClone(settings.yearCaps ?? {});
  const key = String(year);
  const byPerson = { ...(caps[key] ?? {}) };
  if (amount === null) {
    delete byPerson[personId];
  } else {
    byPerson[personId] = amount;
  }
  if (Object.keys(byPerson).length > 0) {
    caps[key] = byPerson;
  } else {
    delete caps[key];
  }
  const next = { ...settings };
  if (Object.keys(caps).length > 0) {
    next.yearCaps = caps;
  } else {
    delete next.yearCaps;
  }
  return next;
}
