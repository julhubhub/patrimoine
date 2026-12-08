// Les phrases de la boutique : séparées de l'écran pour être testées.
import { coinsOf, shopItem, type BuyState, type ShopItem, type Wardrobe } from '../../domain/shop';

/** Ce que dit la vignette d'un objet. */
export function itemBadge(item: ShopItem, state: BuyState, worn: boolean): string {
  switch (state) {
    case 'owned':
      return worn ? '✓ porté' : 'à vous';
    case 'gift':
      return `🎁 niv. ${item.gift ?? ''}`;
    case 'level':
      return `🔒 niv. ${item.minLevel ?? ''}`;
    case 'coins':
    case 'ok':
      return `🪙 ${item.price}`;
  }
}

/** Ce qu'on peut faire de l'objet choisi, quand il n'y a pas de bouton. */
export function itemHint(item: ShopItem, state: BuyState, xp: number, wardrobe: Wardrobe): string | null {
  switch (state) {
    case 'gift':
      return `Offert en atteignant le niveau ${item.gift ?? ''}.`;
    case 'level':
      return `Se débloque au niveau ${item.minLevel ?? ''}.`;
    case 'coins': {
      const missing = item.price - Math.max(0, coinsOf(xp, wardrobe).balance);
      return `Il vous manque ${missing} pièce${missing > 1 ? 's' : ''} (environ ${missing * 10} XP).`;
    }
    default:
      return null;
  }
}

/** Le prochain cadeau ou déblocage, en quelques mots : « Coucher de soleil offert ». */
export function giftLabel(item: ShopItem): string {
  return `${item.label} offert`;
}

/** Le titre porté, entre guillemets, ou null. */
export function wornTitle(titleId: string | undefined): string | null {
  const item = titleId === undefined ? undefined : shopItem(titleId);
  return item === undefined || item.slot !== 'title' ? null : `« ${item.label} »`;
}
