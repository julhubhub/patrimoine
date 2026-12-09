// Les phrases du jeu : ce que rapporte chaque gain d'XP, le titre de la carte du mois.
import type { GameMonth, XpGain, XpReason } from '../../domain/game';
import { formatShare, formatSignedPercent } from '../../domain/money';
import { formatMonthLong, formatMonthName, type MonthKey } from '../../domain/month';

/** Nom court de chaque gain, dans l'ordre d'affichage. */
export const REASON_LABELS: Record<XpReason, string> = {
  checkin: 'Bilan fait',
  early: 'Bilan fait avant le 5',
  imported: 'Mois repris de l’Excel',
  savings: 'Épargne du mois',
  streak: 'Série de plans tenus',
  calm: 'Sang-froid',
  quest: 'Conseil de Claude suivi',
  duo: 'Mois parfait à deux',
  advice: 'Quête du conseil réussie',
  boss: 'Boss du trimestre vaincu',
  'season-plan': 'Défi de saison : plan tenu 5 mois sur 6',
  'season-checkins': 'Défi de saison : 6 bilans sur 6',
  cap: 'Cap de l’année tenu',
  note: 'Baisse du mois expliquée',
};

const ORDER: readonly XpReason[] = [
  'checkin',
  'early',
  'imported',
  'savings',
  'streak',
  'duo',
  'calm',
  'quest',
  'advice',
  'boss',
  'season-plan',
  'season-checkins',
  'cap',
  'note',
];

/** Précision d'un gain : « 104 % de son plan », « bourse −6 %, rien vendu »… (sans montant en euros). */
export function gainDetail(gain: XpGain): string | null {
  switch (gain.reason) {
    case 'savings':
      return gain.ratio === undefined ? 'sans plan d’épargne : 1 XP pour 10 €' : `${formatShare(gain.ratio)} de son plan`;
    case 'streak':
      return `${gain.streak ?? 0} mois de suite`;
    case 'calm':
      return `placements ${formatSignedPercent(gain.drop ?? 0)}, rien retiré`;
    case 'quest':
    case 'advice':
    case 'boss':
      return gain.title ?? null;
    default:
      return null;
  }
}

export interface GainRow {
  reason: XpReason;
  detail: string | null;
  personId: string;
  xp: number;
}

/** Les gains d'un mois, rangés par nature puis par personne. */
export function gainRows(month: GameMonth, people: readonly string[]): GainRow[] {
  return [...month.gains]
    .sort(
      (a, b) =>
        ORDER.indexOf(a.reason) - ORDER.indexOf(b.reason) || people.indexOf(a.personId) - people.indexOf(b.personId),
    )
    .map((gain) => ({ reason: gain.reason, detail: gainDetail(gain), personId: gain.personId, xp: gain.xp }));
}

/** Titre de la carte : toujours positif, plus fort quand les plans sont tenus. */
export function cardTitle(month: GameMonth): string {
  const name = formatMonthName(month.month);
  const capital = name.charAt(0).toUpperCase() + name.slice(1);
  if (month.source === 'import') {
    return `${capital}, dans l’album`;
  }
  return month.allKept ? `${capital}, réussi !` : `${capital}, validé`;
}

/** Petit symbole de la carte (décoratif). */
export function cardStamp(month: GameMonth): string {
  if (month.source === 'import') {
    return '📜';
  }
  return month.allKept ? '🌅' : '⛅';
}

/** « fin 2027 » pour une date lointaine, « mars 2027 » sinon. */
export function horizonText(month: MonthKey, from: MonthKey): string {
  const years = Number(month.slice(0, 4)) - Number(from.slice(0, 4));
  return years >= 3 ? `vers ${month.slice(0, 4)}` : formatMonthLong(month);
}
