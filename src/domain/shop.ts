// La boutique de l'avatar : des pièces gagnées avec l'XP (jamais avec de l'argent réel), un catalogue d'objets
// à acheter, et un objet offert à chaque niveau. Les pièces se recalculent (XP ÷ 10 − achats) : seuls les achats
// et les objets portés sont enregistrés, dans un document par personne (collection `wardrobe`).
// Décision : docs/DECISIONS.md (« La boutique de l'avatar »).

/** Une pièce pour 10 XP gagnée. */
export const XP_PER_COIN = 10;

/** Les rayons de la boutique : un objet porté au plus par rayon. */
export const SHOP_SLOTS = ['frame', 'background', 'outfit', 'hat', 'pet', 'effect', 'title'] as const;
export type ShopSlot = (typeof SHOP_SLOTS)[number];

export const SLOT_LABELS: Record<ShopSlot, string> = {
  frame: 'Cadres',
  background: 'Fonds',
  outfit: 'Tenues',
  hat: 'Coiffes',
  pet: 'Compagnons',
  effect: 'Effets',
  title: 'Titres',
};

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Commun',
  rare: 'Rare',
  epic: 'Épique',
  legendary: 'Légende',
};

export interface ShopItem {
  id: string;
  slot: ShopSlot;
  label: string;
  rarity: Rarity;
  /** Prix en pièces ; 0 pour un objet offert. */
  price: number;
  /** Niveau demandé pour l'acheter. */
  minLevel?: number;
  /** Offert (gratuit) en atteignant ce niveau ; il ne s'achète pas. */
  gift?: number;
}

/** Le catalogue. L'ordre est celui de l'affichage, du moins cher au plus rare. */
export const SHOP_ITEMS: readonly ShopItem[] = [
  // Cadres
  { id: 'frame-neon', slot: 'frame', label: 'Néon', rarity: 'common', price: 0, gift: 3 },
  { id: 'frame-pixel', slot: 'frame', label: 'Pixel', rarity: 'common', price: 35 },
  { id: 'frame-flames', slot: 'frame', label: 'Flammes', rarity: 'rare', price: 70 },
  { id: 'frame-rainbow', slot: 'frame', label: 'Arc-en-ciel', rarity: 'rare', price: 0, gift: 10 },
  { id: 'frame-gold', slot: 'frame', label: 'Or massif', rarity: 'epic', price: 150, minLevel: 5 },
  { id: 'frame-cosmic', slot: 'frame', label: 'Cosmique', rarity: 'legendary', price: 300, minLevel: 8 },
  // Fonds
  { id: 'bg-sunset', slot: 'background', label: 'Coucher de soleil', rarity: 'common', price: 0, gift: 2 },
  { id: 'bg-mountain', slot: 'background', label: 'Montagne', rarity: 'common', price: 40 },
  { id: 'bg-ocean', slot: 'background', label: 'Océan', rarity: 'common', price: 40 },
  { id: 'bg-stars', slot: 'background', label: 'Ciel étoilé', rarity: 'rare', price: 0, gift: 9 },
  { id: 'bg-city', slot: 'background', label: 'Ville la nuit', rarity: 'rare', price: 75 },
  { id: 'bg-aurora', slot: 'background', label: 'Aurore boréale', rarity: 'epic', price: 140, minLevel: 5 },
  { id: 'bg-treasure', slot: 'background', label: 'Trésor', rarity: 'legendary', price: 280, minLevel: 10 },
  // Tenues (par-dessus la tenue du palier)
  { id: 'outfit-bowtie', slot: 'outfit', label: 'Nœud papillon', rarity: 'common', price: 0, gift: 8 },
  { id: 'outfit-stripes', slot: 'outfit', label: 'Marinière', rarity: 'common', price: 35 },
  { id: 'outfit-jersey', slot: 'outfit', label: 'Maillot n° 1', rarity: 'rare', price: 70 },
  { id: 'outfit-hoodie', slot: 'outfit', label: 'Capuche de joueur', rarity: 'rare', price: 80 },
  { id: 'outfit-tux', slot: 'outfit', label: 'Smoking', rarity: 'epic', price: 160, minLevel: 6 },
  { id: 'outfit-armor', slot: 'outfit', label: 'Armure', rarity: 'legendary', price: 320, minLevel: 9 },
  // Coiffes
  { id: 'hat-beanie', slot: 'hat', label: 'Bonnet', rarity: 'common', price: 0, gift: 5 },
  { id: 'hat-cap', slot: 'hat', label: 'Casquette', rarity: 'common', price: 35 },
  { id: 'hat-flowers', slot: 'hat', label: 'Couronne de fleurs', rarity: 'rare', price: 70 },
  { id: 'hat-pirate', slot: 'hat', label: 'Chapeau de pirate', rarity: 'rare', price: 90 },
  { id: 'hat-wizard', slot: 'hat', label: 'Chapeau de magicien', rarity: 'epic', price: 170, minLevel: 7 },
  { id: 'hat-halo', slot: 'hat', label: 'Auréole', rarity: 'legendary', price: 260, minLevel: 9 },
  // Compagnons
  { id: 'pet-hamster', slot: 'pet', label: 'Hamster', rarity: 'common', price: 40 },
  { id: 'pet-cat', slot: 'pet', label: 'Chat', rarity: 'rare', price: 0, gift: 4 },
  { id: 'pet-fox', slot: 'pet', label: 'Renard', rarity: 'rare', price: 80 },
  { id: 'pet-owl', slot: 'pet', label: 'Hibou', rarity: 'rare', price: 90 },
  { id: 'pet-dragon', slot: 'pet', label: 'Bébé dragon', rarity: 'legendary', price: 350, minLevel: 8 },
  // Effets
  { id: 'effect-glow', slot: 'effect', label: 'Halo', rarity: 'common', price: 40 },
  { id: 'effect-sparkles', slot: 'effect', label: 'Étincelles', rarity: 'rare', price: 0, gift: 7 },
  { id: 'effect-hearts', slot: 'effect', label: 'Petits cœurs', rarity: 'rare', price: 70 },
  { id: 'effect-confetti', slot: 'effect', label: 'Confettis', rarity: 'epic', price: 150, minLevel: 5 },
  { id: 'effect-orbit', slot: 'effect', label: 'Orbite d’étoiles', rarity: 'legendary', price: 300, minLevel: 9 },
  // Titres (affichés sous le prénom ; des mots valables pour chacun)
  { id: 'title-squirrel', slot: 'title', label: 'Esprit écureuil', rarity: 'common', price: 0, gift: 6 },
  { id: 'title-booklet', slot: 'title', label: 'Pro du livret', rarity: 'common', price: 25 },
  { id: 'title-rock', slot: 'title', label: 'Roc des marchés', rarity: 'rare', price: 60 },
  { id: 'title-lynx', slot: 'title', label: 'Œil de lynx', rarity: 'rare', price: 60 },
  { id: 'title-duo', slot: 'title', label: 'Duo de choc', rarity: 'rare', price: 70 },
  { id: 'title-legend', slot: 'title', label: 'Légende du PEA', rarity: 'legendary', price: 250, minLevel: 10 },
];

const BY_ID = new Map(SHOP_ITEMS.map((item) => [item.id, item]));

export function shopItem(id: string): ShopItem | undefined {
  return BY_ID.get(id);
}

/** Les objets portés : un identifiant d'objet par rayon. */
export type WornItems = Partial<Record<ShopSlot, string>>;

/** La garde-robe d'une personne : ses achats et ce qu'elle porte. */
export interface Wardrobe {
  personId: string;
  /** Objets achetés (les objets offerts n'y sont pas : ils se déduisent du niveau). */
  owned: string[];
  worn: WornItems;
}

export function emptyWardrobe(personId: string): Wardrobe {
  return { personId, owned: [], worn: {} };
}

/** Pièces gagnées, dépensées, et le solde (jamais affiché sous 0 : voir `balance`). */
export function coinsOf(xp: number, wardrobe: Wardrobe): { earned: number; spent: number; balance: number } {
  const earned = Math.floor(Math.max(0, xp) / XP_PER_COIN);
  const spent = wardrobe.owned.reduce((total, id) => total + (shopItem(id)?.price ?? 0), 0);
  // Après « Repartir au niveau 1 », l'XP baisse mais les achats restent : le solde peut passer sous 0.
  return { earned, spent, balance: earned - spent };
}

/** Vrai si la personne a l'objet : acheté, ou offert par son niveau. */
export function ownsItem(item: ShopItem, wardrobe: Wardrobe, level: number): boolean {
  return item.gift !== undefined ? level >= item.gift : wardrobe.owned.includes(item.id);
}

export type BuyState = 'owned' | 'gift' | 'level' | 'coins' | 'ok';

/** Ce qu'on peut faire d'un objet : déjà à soi, offert plus tard, niveau trop bas, pas assez de pièces, ou acheter. */
export function buyState(item: ShopItem, wardrobe: Wardrobe, level: number, xp: number): BuyState {
  if (ownsItem(item, wardrobe, level)) {
    return 'owned';
  }
  if (item.gift !== undefined) {
    return 'gift';
  }
  if (item.minLevel !== undefined && level < item.minLevel) {
    return 'level';
  }
  return coinsOf(xp, wardrobe).balance >= item.price ? 'ok' : 'coins';
}

/** Acheter un objet (et le porter tout de suite). Refuse un achat impossible : l'écran ne doit pas le proposer. */
export function withPurchase(wardrobe: Wardrobe, itemId: string, level: number, xp: number): Wardrobe {
  const item = shopItem(itemId);
  if (item === undefined || buyState(item, wardrobe, level, xp) !== 'ok') {
    throw new Error(`Achat impossible : ${itemId}`);
  }
  return { ...wardrobe, owned: [...wardrobe.owned, itemId], worn: { ...wardrobe.worn, [item.slot]: itemId } };
}

/** Porter un objet qu'on a (ou retirer celui d'un rayon avec null). */
export function withWorn(wardrobe: Wardrobe, slot: ShopSlot, itemId: string | null, level: number): Wardrobe {
  const worn = { ...wardrobe.worn };
  if (itemId === null) {
    delete worn[slot];
    return { ...wardrobe, worn };
  }
  const item = shopItem(itemId);
  if (item === undefined || item.slot !== slot || !ownsItem(item, wardrobe, level)) {
    throw new Error(`Objet non disponible : ${itemId}`);
  }
  return { ...wardrobe, worn: { ...worn, [slot]: itemId } };
}

/** Ce qui se voit vraiment : les objets portés que la personne a encore (un cadeau perdu en repartant au niveau 1 tombe). */
export function visibleItems(wardrobe: Wardrobe | undefined, level: number): WornItems {
  const visible: WornItems = {};
  if (wardrobe === undefined) {
    return visible;
  }
  for (const slot of SHOP_SLOTS) {
    const id = wardrobe.worn[slot];
    const item = id === undefined ? undefined : shopItem(id);
    if (item !== undefined && item.slot === slot && ownsItem(item, wardrobe, level)) {
      visible[slot] = item.id;
    }
  }
  return visible;
}

/** Les objets offerts à un niveau précis (pour annoncer le prochain cadeau). */
export function giftsAt(level: number): ShopItem[] {
  return SHOP_ITEMS.filter((item) => item.gift === level);
}

/** Le prochain cadeau de niveau au-dessus du niveau actuel, ou null s'il n'y en a plus. */
export function nextGift(level: number): ShopItem | null {
  return (
    [...SHOP_ITEMS]
      .filter((item) => item.gift !== undefined && item.gift > level)
      .sort((a, b) => (a.gift ?? 0) - (b.gift ?? 0))[0] ?? null
  );
}
