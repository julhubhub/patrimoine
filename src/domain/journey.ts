// « Notre aventure » : le chemin vers le cap du foyer (2 M€ à 50 ans), ses étapes et le rythme d'épargne nécessaire.
// Hypothèses (validées le 2026-12-08) : rendement moyen de 5 % par an, versements qui augmentent
// de 3 % par an avec les salaires. Ce sont des hypothèses, jamais des promesses ; décision : docs/DECISIONS.md.
import { budgetLines, budgetSummary } from './budget';
import { toHousehold } from './household';
import { addMonths, monthsBetween, type MonthKey } from './month';
import { latestMonth, netWorthSeries } from './networth';
import { monthlyRate } from './projection';
import type { AppData } from './types';

export const JOURNEY = {
  /** Le cap, en euros (valeur de l'époque, pas en euros d'aujourd'hui). */
  target: 2_000_000,
  /** À l'âge de la personne la plus âgée du foyer. */
  age: 50,
  annualRate: 0.05,
  /** Hausse annuelle des versements (suivent les salaires). */
  yearlyGrowth: 0.03,
  /** Inflation supposée, pour dire ce que vaudra le cap en euros d'aujourd'hui. */
  inflation: 0.02,
} as const;

/** Les étapes du chemin. */
export const MILESTONES = [10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 1_500_000, 2_000_000] as const;

/** Au-delà, une projection est jugée hors d'atteinte (50 ans). */
const LIMIT_MONTHS = 600;

export interface Milestone {
  amount: number;
  /** Premier bilan où le patrimoine l'a atteinte ; null si pas encore. */
  reachedMonth: MonthKey | null;
  /** Mois estimé au rythme prévu ; null si déjà atteinte ou hors d'atteinte. */
  estimatedMonth: MonthKey | null;
}

export interface Journey {
  /** Mois du dernier bilan, point de départ des calculs. */
  month: MonthKey;
  total: number;
  target: number;
  /** Part du cap déjà atteinte (0 à 1). */
  progress: number;
  /** Fin de l'année des 50 ans de la personne la plus âgée ; null sans année de naissance. */
  targetMonth: MonthKey | null;
  /** Épargne prévue par mois aujourd'hui (budget). */
  plannedMonthly: number;
  /** Versement mensuel à prévoir dès maintenant (puis +3 %/an) pour atteindre le cap à la date ; null sans date. */
  requiredMonthly: number | null;
  /** Mois estimé du cap au rythme prévu ; null s'il est hors d'atteinte. */
  projectedMonth: MonthKey | null;
  /** Ce que vaudra le cap en euros d'aujourd'hui, à la date visée ; null sans date. */
  targetInTodayEuros: number | null;
  milestones: Milestone[];
}

/** Valeur atteinte chaque mois en partant de `start`, avec un versement initial qui augmente chaque année. */
export function projectPath(start: number, monthly: number, months: number): number[] {
  const rate = monthlyRate(JOURNEY.annualRate);
  const values: number[] = [];
  let value = start;
  for (let index = 0; index < months; index += 1) {
    value = value * (1 + rate) + monthly * (1 + JOURNEY.yearlyGrowth) ** Math.floor(index / 12);
    values.push(value);
  }
  return values;
}

/** Versement initial (puis +3 %/an) pour passer de `start` à `target` en `months` mois ; 0 si déjà atteint. */
export function requiredMonthly(start: number, target: number, months: number): number {
  if (months <= 0) {
    return start >= target ? 0 : Number.POSITIVE_INFINITY;
  }
  const fromStart = projectPath(start, 0, months).at(-1) ?? start;
  const perEuro = projectPath(0, 1, months).at(-1) ?? 0;
  return Math.max(0, (target - fromStart) / perEuro);
}

/** Le chemin du foyer, ou null tant qu'il n'y a aucun bilan. */
export function journeyOf(data: AppData): Journey | null {
  const household = toHousehold(data);
  const month = latestMonth(household);
  if (month === null) {
    return null;
  }
  const series = netWorthSeries(household);
  const total = series.find((point) => point.month === month)?.total ?? 0;
  const people = data.settings?.people ?? [];
  const plannedMonthly = budgetSummary(budgetLines(data, month), people).household.savings;

  const years = people.flatMap((person) => (person.birthYear === undefined ? [] : [person.birthYear]));
  const targetMonth = years.length === 0 ? null : `${Math.min(...years) + JOURNEY.age}-12`;
  const remaining = targetMonth === null ? null : monthsBetween(month, targetMonth);

  const path = projectPath(total, plannedMonthly, LIMIT_MONTHS);
  const monthReaching = (amount: number): MonthKey | null => {
    const index = path.findIndex((value) => value >= amount);
    return index < 0 ? null : addMonths(month, index + 1);
  };

  return {
    month,
    total,
    target: JOURNEY.target,
    progress: Math.min(1, Math.max(0, total / JOURNEY.target)),
    targetMonth,
    plannedMonthly,
    requiredMonthly: remaining === null ? null : requiredMonthly(total, JOURNEY.target, remaining),
    projectedMonth: total >= JOURNEY.target ? month : monthReaching(JOURNEY.target),
    targetInTodayEuros: remaining === null ? null : JOURNEY.target / (1 + JOURNEY.inflation) ** (remaining / 12),
    milestones: MILESTONES.map((amount) => {
      const reachedMonth = series.find((point) => point.total >= amount)?.month ?? null;
      return { amount, reachedMonth, estimatedMonth: reachedMonth === null ? monthReaching(amount) : null };
    }),
  };
}
