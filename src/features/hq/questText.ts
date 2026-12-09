// Les textes du tableau des quêtes : séparés de l'écran pour être testés.
import type { QuestItem, QuestProgress, QuestSource, QuestStatus } from '../../domain/questBoard';
import { formatEuro } from '../../domain/money';
import { formatMonthName, type MonthKey } from '../../domain/month';

export const SOURCE_LABELS: Record<QuestSource, string> = {
  routine: 'Routine',
  plan: 'Plan',
  duo: 'Duo',
  advice: 'Conseil',
  claude: 'Claude',
  bonus: 'Bonus',
  boss: 'Boss',
  season: 'Saison',
};

export const STATUS_LABELS: Record<QuestStatus, string> = {
  done: 'réussie',
  open: 'en cours',
  missed: 'manquée',
};

/** Le symbole d'une quête (décoratif). */
export function questIcon(item: QuestItem): string {
  switch (item.source) {
    case 'routine':
      return '🧾';
    case 'plan':
      return '💪';
    case 'duo':
      return '🤝';
    case 'advice':
      return item.adviceKind === 'pea' ? '📈' : item.adviceKind === 'current-account' ? '💤' : '🛡️';
    case 'claude':
      return '🤖';
    case 'bonus':
      return item.id === 'note' ? '✍️' : '🧊';
    case 'boss':
      return '🐉';
    case 'season':
      return '🏆';
  }
}

/** L'avancement en mots (les montants passent par formatEuro, donc se masquent). */
export function progressText(progress: QuestProgress): string {
  switch (progress.kind) {
    case 'euro':
      return `${formatEuro(progress.value)} sur ${formatEuro(progress.target)}`;
    case 'ceiling':
      return `${formatEuro(progress.value)} sur le compte, à ramener sous ${formatEuro(progress.target)}`;
    case 'count':
      return `${progress.value} sur ${progress.target}`;
  }
}

/** Part accomplie, entre 0 et 1, pour la barre. */
export function progressRatio(progress: QuestProgress): number {
  if (progress.kind === 'ceiling') {
    return progress.value <= progress.target ? 1 : Math.max(0, progress.target / progress.value);
  }
  return progress.target <= 0 ? 1 : Math.min(1, Math.max(0, progress.value / progress.target));
}

/** « +150 XP chacun » ou « +400 XP pour Alex ». */
export function xpText(item: QuestItem, names: ReadonlyMap<string, string>, peopleCount: number): string {
  if (item.personIds.length >= peopleCount && peopleCount > 1) {
    return `+${item.xp} XP chacun`;
  }
  const who = item.personIds.map((id) => names.get(id) ?? '?').join(' et ');
  return `+${item.xp} XP pour ${who}`;
}

/** « janvier à mars 2026 » pour un trimestre. */
export function quarterRange(start: MonthKey): string {
  const [year = '', month = '1'] = start.split('-');
  const end = `${year}-${String(Number(month) + 2).padStart(2, '0')}`;
  return `${formatMonthName(start)} à ${formatMonthName(end)} ${year}`;
}
