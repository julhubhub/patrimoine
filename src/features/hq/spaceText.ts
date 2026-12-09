// Les textes de l'espace de chacun au QG (frise de saison, boutons d'action) : séparés de l'écran pour être testés.
import type { Page } from '../../app/routes';
import type { SeasonCellState } from '../../domain/hq';
import { formatMonthName, type MonthKey } from '../../domain/month';
import type { QuestItem } from '../../domain/questBoard';
import type { Todo } from '../../domain/todos';

const SHORT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « 2026-11 » → « nov. ». */
export function shortMonth(month: MonthKey): string {
  return SHORT_MONTHS[Number(month.slice(5, 7)) - 1] ?? month;
}

/** Ce que veut dire chaque case de la frise, pour une personne. */
export const TRAIL_LABELS: Record<SeasonCellState, string> = {
  kept: 'plan tenu',
  done: 'bilan fait, plan pas tenu',
  missed: 'mois manqué',
  current: 'mois en cours',
  future: 'à venir',
};

/** « Mois 5 sur 6 : novembre » ; le Prologue peut compter moins de 6 mois. */
export function trailTitle(chapter: number, month: MonthKey, total = 6): string {
  return `Mois ${chapter} sur ${total} : ${formatMonthName(month)}`;
}

/** Un bouton d'action : où il mène et ce qu'il dit. */
export interface ActionLink {
  label: string;
  page: Page;
  param?: string;
  sub?: string;
}

/** Le bouton à droite d'une quête encore à jouer ; null quand il n'y a rien à faire ailleurs (duo, sang-froid…). */
export function questLink(item: QuestItem, month: MonthKey, personId: string): ActionLink | null {
  if (item.status !== 'open') {
    return null;
  }
  switch (item.source) {
    case 'routine':
    case 'plan':
      return { label: item.source === 'routine' ? 'Mettre à jour' : 'Faire le bilan', page: 'bilan', param: month, sub: personId };
    case 'advice':
      return { label: 'Voir le conseil', page: 'conseils' };
    case 'claude':
      return { label: 'Répondre', page: 'conseils' };
    case 'boss':
      return { label: 'Voir l’objectif', page: 'objectifs' };
    case 'bonus':
      return item.id === 'note' ? { label: 'Expliquer', page: 'bilan', param: month, sub: personId } : null;
    default:
      return null;
  }
}

export interface TodoView {
  icon: string;
  title: string;
  detail: string;
  link: ActionLink;
}

/** Un manque de la liste « il vous manque », en mots, avec son bouton. */
export function todoView(todo: Todo, personId: string): TodoView {
  switch (todo.kind) {
    case 'accounts':
      return {
        icon: '🏦',
        title: 'Ajouter vos comptes',
        detail: 'sans compte à votre nom, pas de bilan ni d’XP',
        link: { label: 'Ajouter', page: 'reglages' },
      };
    case 'contributions':
      return {
        icon: '📈',
        title: todo.count === 1 ? 'Indiquer votre versement' : `Indiquer vos ${todo.count} versements`,
        detail: 'pour séparer votre effort de la météo des marchés',
        link: { label: 'Compléter', page: 'bilan', param: todo.month, sub: personId },
      };
    case 'plan':
      return {
        icon: '🎯',
        title: 'Fixer votre épargne du mois',
        detail: 'au Budget : elle ouvre les quêtes « plan tenu »',
        link: { label: 'Ouvrir le budget', page: 'budget' },
      };
    case 'birthYear':
      return {
        icon: '🎂',
        title: 'Renseigner votre année de naissance',
        detail: 'pour des conseils adaptés à votre âge',
        link: { label: 'Renseigner', page: 'reglages' },
      };
  }
}

/** L'XP d'une quête vue depuis son espace : « +150 XP », ou « +100 XP chacun » pour une quête du foyer. */
export function spaceXpText(item: QuestItem, peopleCount: number): string {
  return item.personIds.length > 1 && item.personIds.length >= peopleCount ? `+${item.xp} XP chacun` : `+${item.xp} XP`;
}
