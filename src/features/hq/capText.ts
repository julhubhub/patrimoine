// Les phrases du Cap de l'année : séparées de l'écran pour être testées.
import { formatEuro } from '../../domain/money';
import { formatMonthName } from '../../domain/month';
import { capReached, type YearCap } from '../../domain/yearCap';

export type CapTone = 'reached' | 'ahead' | 'behind' | 'start' | 'none';

/** Où en est le cap, en une phrase, avec une flèche (jamais la couleur seule). */
export function capStatus(cap: YearCap): { tone: CapTone; text: string } {
  if (cap.goal <= 0) {
    return { tone: 'none', text: 'Pas encore de cap : indiquez votre épargne dans le Budget, ou fixez un cap.' };
  }
  if (cap.through === null) {
    return { tone: 'start', text: `Le cap ${cap.year} démarre avec le bilan de janvier.` };
  }
  if (capReached(cap)) {
    return { tone: 'reached', text: `★ Cap atteint : ${formatEuro(cap.saved)} mis de côté` };
  }
  const gap = cap.saved - cap.expected;
  if (cap.aheadSince !== null) {
    const since = ` depuis ${formatMonthName(cap.aheadSince)}`;
    return Math.abs(gap) < 1
      ? { tone: 'ahead', text: `▲ Pile dans le rythme${since}` }
      : { tone: 'ahead', text: `▲ En avance de ${formatEuro(gap)}${since}` };
  }
  return { tone: 'behind', text: `▼ En retard de ${formatEuro(-gap)} sur le rythme prévu` };
}

/** D'où vient le montant visé. */
export function capSourceText(cap: YearCap, plan: number): string {
  if (cap.custom) {
    return 'cap choisi par vous';
  }
  return plan > 0 ? `votre épargne prévue × 12 (${formatEuro(plan)} par mois)` : 'aucune épargne prévue au Budget';
}

/** Le bonus de fin d'année : compté, ou pas encore (l'année a commencé avant le départ du jeu). */
export function capBonusText(counts: boolean, year: number, xp: number): string {
  return counts
    ? `Cap tenu au bilan de décembre : +${xp} XP.`
    : `Cette année sert d’entraînement : le bonus de +${xp} XP commence avec le Cap ${year + 1}.`;
}

/** Une ligne courte pour le foyer : « 5 200 € sur 19 200 € · ▲ 300 € d'avance ». */
export function householdCapText(total: { goal: number; saved: number; expected: number }): string {
  const gap = total.saved - total.expected;
  const pace =
    Math.abs(gap) < 1
      ? 'pile dans le rythme'
      : gap > 0
        ? `▲ ${formatEuro(gap)} d’avance`
        : `▼ ${formatEuro(-gap)} de retard`;
  return `${formatEuro(total.saved)} sur ${formatEuro(total.goal)} · ${pace}`;
}
