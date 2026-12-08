// Les textes du QG : séparés de l'écran pour être testés.
import type { Ghost, NextAction, SeasonCellState } from '../../domain/hq';
import { formatEuro } from '../../domain/money';
import { formatMonthLong, formatMonthName, type MonthKey } from '../../domain/month';
import { ofName } from '../../domain/text';

export const CELL_LABELS: Record<SeasonCellState, string> = {
  kept: 'plans tenus',
  done: 'bilan fait',
  missed: 'pas de bilan',
  current: 'en cours',
  future: 'à venir',
};

/** « janvier à juin 2026 » */
export function seasonRange(start: MonthKey): string {
  const [year = ''] = start.split('-');
  const end = start.endsWith('-01') ? `${year}-06` : `${year}-12`;
  return `${formatMonthName(start)} à ${formatMonthName(end)} ${year}`;
}

/** La météo des marchés : un ciel selon l'effet des marchés rapporté au patrimoine. */
export function weatherOf(market: number, total: number): { icon: string; label: string } {
  const ratio = total > 0 ? market / total : 0;
  if (ratio >= 0.01) {
    return { icon: '☀️', label: 'Grand beau' };
  }
  if (ratio > 0) {
    return { icon: '🌤️', label: 'Éclaircies' };
  }
  if (ratio > -0.01) {
    return { icon: '☁️', label: 'Nuageux' };
  }
  return { icon: '🌧️', label: 'Averses' };
}

/** L'écart avec le fantôme, en une phrase. */
export function ghostText(ghost: Ghost): string {
  const months = ghost.monthsAhead;
  if (months !== null && months !== 0) {
    const count = Math.abs(months);
    return months > 0
      ? `${count} mois d’épargne d’avance sur votre fantôme`
      : `${count} mois d’épargne de retard sur votre fantôme`;
  }
  if (Math.abs(ghost.gap) < 1) {
    return 'Au coude-à-coude avec votre fantôme';
  }
  return ghost.gap > 0
    ? `${formatEuro(ghost.gap)} d’avance sur votre fantôme`
    : `${formatEuro(-ghost.gap)} de retard sur votre fantôme`;
}

/** Le grand bouton du QG : texte, précision, XP et destination. */
export interface ActionView {
  title: string;
  detail: string;
  xp: string | null;
  page: 'bilan' | 'conseils' | 'aventure';
}

export function actionView(next: NextAction): ActionView {
  switch (next.kind) {
    case 'checkin':
      return {
        title: `Faire le bilan ${ofName(formatMonthLong(next.month))}`,
        detail: 'Deux minutes : les derniers soldes sont déjà remplis.',
        xp: `jusqu’à +${next.xp} XP chacun`,
        page: 'bilan',
      };
    case 'quest':
      return {
        title: next.title,
        detail: 'Une priorité de Claude attend votre réponse.',
        xp: `+${next.xp} XP chacun si c’est fait`,
        page: 'conseils',
      };
    case 'advice':
      return {
        title: next.count === 1 ? '1 conseil à faire' : `${next.count} conseils à faire`,
        detail: 'Vos chiffres montrent quelque chose à régler.',
        xp: null,
        page: 'conseils',
      };
    case 'clear':
      return {
        title: 'Tout est fait pour ce mois-ci',
        detail: 'Rendez-vous au prochain bilan. En attendant, votre route est par ici.',
        xp: null,
        page: 'aventure',
      };
  }
}
