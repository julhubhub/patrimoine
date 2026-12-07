// Phrases de l'écran Objectifs : l'état de chaque objectif, sa projection et ce qu'il faudrait faire.
// Les calculs sont dans src/domain/projection.ts ; ce fichier les écrit en français.
import { formatEuro } from '../../domain/money';
import { formatDuration, formatMonthLong, monthsBetween, type MonthKey } from '../../domain/month';
import type { GoalProjection, GoalStatus } from '../../domain/projection';
import { joinNames, ofName } from '../../domain/text';
import type { Goal, Person } from '../../domain/types';

export const STATUS_LABELS: Record<GoalStatus, string> = {
  reached: 'Atteint',
  'on-track': 'En bonne voie',
  late: 'En retard',
  past: 'Date dépassée',
};

/** « 1 atteint », « 2 atteints », « 2 en bonne voie », « 1 en retard », « 1 à la date dépassée ». */
export function statusCount(status: GoalStatus, count: number): string {
  switch (status) {
    case 'reached':
      return `${count} atteint${count > 1 ? 's' : ''}`;
    case 'on-track':
      return `${count} en bonne voie`;
    case 'late':
      return `${count} en retard`;
    case 'past':
      return `${count} à la date dépassée`;
  }
}

/** « 15 000 € pour fin juin 2027, dans 6 mois » (sans durée quand le mois visé est passé ou en cours). */
export function targetText(goal: Goal, now: MonthKey): string {
  const months = monthsBetween(now, goal.targetMonth);
  const delay = months > 0 ? `, dans ${formatDuration(months)}` : '';
  return `${formatEuro(goal.target)} pour fin ${formatMonthLong(goal.targetMonth)}${delay}`;
}

// La part du montant prévu qui vient du rendement supposé (ou qu'il retire, s'il est négatif).
function returnText(projection: GoalProjection): string {
  const gain = Math.round(projection.projected - projection.paidIn);
  if (gain >= 1) {
    return `, dont ${formatEuro(gain)} de rendement supposé`;
  }
  return gain <= -1 ? `, après ${formatEuro(-gain)} de baisse supposée` : '';
}

/** Où l'objectif en sera à sa date, au rythme prévu. */
export function projectionText(projection: GoalProjection): string {
  const { goal } = projection;
  const end = `fin ${formatMonthLong(goal.targetMonth)}`;
  switch (projection.status) {
    case 'reached':
      return `Montant réuni : ${formatEuro(projection.current)} pour ${formatEuro(goal.target)} visés.`;
    case 'on-track': {
      const early =
        projection.reachMonth !== null && projection.reachMonth < goal.targetMonth
          ? ` Montant atteint dès ${formatMonthLong(projection.reachMonth)}.`
          : '';
      return `Au rythme prévu : ${formatEuro(projection.projected)} ${end}${returnText(projection)}.${early}`;
    }
    case 'late':
      return `Au rythme prévu : ${formatEuro(projection.projected)} ${end}${returnText(projection)}. Il manquerait ${formatEuro(goal.target - projection.projected)}.`;
    case 'past':
      return `La date visée est passée : ${formatEuro(projection.current)} réunis sur ${formatEuro(goal.target)}.`;
  }
}

/** Ce qu'il faudrait faire pour un objectif en retard ou à la date passée ; null sinon. */
export function catchUpText(projection: GoalProjection): string | null {
  const { goal, reachMonth } = projection;
  const reach = reachMonth === null ? null : formatMonthLong(reachMonth);
  if (projection.status === 'late') {
    const instead = goal.monthly > 0 ? ` au lieu de ${formatEuro(goal.monthly)}` : '';
    const otherwise =
      reach === null
        ? 'Au rythme prévu, il ne serait pas atteint d’ici 50 ans.'
        : `Sinon, au rythme prévu, il serait atteint en ${reach}.`;
    return `Pour tenir la date : ${formatEuro(projection.requiredMonthly ?? 0)} par mois${instead}. ${otherwise}`;
  }
  if (projection.status === 'past') {
    return reach === null
      ? 'Choisissez une nouvelle date ou un autre montant.'
      : `Au rythme prévu, le montant serait réuni en ${reach} : choisissez une nouvelle date.`;
  }
  return null;
}

/** D'où vient l'argent compté : « Livret A d’Alex (9 800 €), LDDS de Sam (5 500 €) et 600 € mis de côté ailleurs ». */
export function fundingText({ goal, accounts }: GoalProjection, people: readonly Person[]): string {
  const parts = accounts.map(({ account, balance }) => {
    const owner = people.find((person) => person.id === account.ownerId);
    // Le titulaire n'est utile que s'il y a plusieurs personnes.
    const whose = owner === undefined || people.length < 2 ? '' : ` ${ofName(owner.name)}`;
    return `${account.name}${whose} (${formatEuro(balance)})`;
  });
  if (goal.startAmount > 0) {
    parts.push(`${formatEuro(goal.startAmount)} mis de côté ailleurs`);
  }
  if (parts.length > 0) {
    return joinNames(parts);
  }
  return goal.accountIds.length > 0 ? 'Les comptes liés n’ont pas encore de solde.' : 'Rien pour l’instant.';
}

const rateFormatter = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 2 });

/** « 1,5 % par an », ou « Aucun (0 %) ». */
export function rateText(annualRate: number): string {
  return annualRate === 0 ? 'Aucun (0 %)' : `${rateFormatter.format(annualRate)} par an`;
}

/** Les versements prévus pour les objectifs, comparés à l'épargne prévue au budget. */
export function overviewText(plannedMonthly: number, budgetSavings: number): { text: string; over: boolean } {
  if (plannedMonthly <= 0) {
    return { text: 'Aucun versement mensuel n’est prévu pour vos objectifs en cours.', over: false };
  }
  const planned = `Vos objectifs prévoient ${formatEuro(plannedMonthly)} de versements par mois`;
  if (budgetSavings <= 0) {
    return {
      text: `${planned}. Ajoutez votre épargne prévue au budget pour vérifier qu’elle suffit.`,
      over: false,
    };
  }
  if (plannedMonthly > budgetSavings) {
    return {
      text: `${planned}, plus que les ${formatEuro(budgetSavings)} d’épargne prévus au budget : augmentez l’épargne prévue, ou ajustez un objectif.`,
      over: true,
    };
  }
  return { text: `${planned}, sur ${formatEuro(budgetSavings)} d’épargne prévus au budget.`, over: false };
}
