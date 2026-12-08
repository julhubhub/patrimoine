// Les avatars : un personnage dessiné par l'application (aucune image externe), composé à la main par chacun
// et qui évolue avec le niveau (tenue, cadre, accessoires débloqués). Décision : docs/DECISIONS.md (« Avatars »).
// Les couleurs de peau, de cheveux et de tenue sont des pigments d'illustration, pas des couleurs d'interface :
// elles restent les mêmes en clair et en sombre (le fond et le cadre, eux, suivent le thème).

/** Silhouette : féminine ou masculine (épaules, cils). Chaque coiffure va avec les deux. */
export const AVATAR_BASES = ['f', 'm'] as const;
export type AvatarBase = (typeof AVATAR_BASES)[number];
export const BASE_LABELS: Record<AvatarBase, string> = { f: 'Féminine', m: 'Masculine' };

export const SKIN_TONES = [
  { color: '#f6d7c3', label: 'Très claire' },
  { color: '#eebf9c', label: 'Claire' },
  { color: '#d19a72', label: 'Mate' },
  { color: '#a86b47', label: 'Brune' },
  { color: '#6e4630', label: 'Foncée' },
] as const;

export const HAIR_COLORS = [
  { color: '#1d1612', label: 'Noir' },
  { color: '#3b2a20', label: 'Brun foncé' },
  { color: '#7a4a2a', label: 'Châtain' },
  { color: '#b4532a', label: 'Roux' },
  { color: '#e3c27a', label: 'Blond' },
  { color: '#a9a9b3', label: 'Gris' },
] as const;

export const HAIR_STYLES = ['long', 'bob', 'bun', 'short', 'curly', 'buzz'] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];
export const HAIR_STYLE_LABELS: Record<HairStyle, string> = {
  long: 'Longs',
  bob: 'Carré',
  bun: 'Chignon',
  short: 'Courts',
  curly: 'Bouclés',
  buzz: 'Très courts',
};

export const OUTFIT_COLORS = [
  { color: '#c7509a', label: 'Framboise' },
  { color: '#2f6fd6', label: 'Bleu' },
  { color: '#2f9e74', label: 'Vert' },
  { color: '#e08a3c', label: 'Orange' },
  { color: '#5b4bc4', label: 'Violet' },
  { color: '#3d3d4a', label: 'Anthracite' },
] as const;

/** Accessoires, et le niveau qui les débloque. */
export const ACCESSORIES = [
  { id: 'none', label: 'Aucun', level: 1 },
  { id: 'glasses', label: 'Lunettes', level: 1 },
  { id: 'headphones', label: 'Casque', level: 6 },
  { id: 'crown', label: 'Couronne', level: 10 },
] as const;
export type Accessory = (typeof ACCESSORIES)[number]['id'];

/** Les paliers de l'avatar : la tenue et le cadre changent avec le niveau. */
export const AVATAR_TIERS = [
  { tier: 1, level: 1, outfit: 'T-shirt', frame: 'Simple' },
  { tier: 2, level: 3, outfit: 'Sweat', frame: 'Couleur' },
  { tier: 3, level: 5, outfit: 'Veste', frame: 'Lauriers' },
  { tier: 4, level: 8, outfit: 'Écharpe et cape', frame: 'Étoiles' },
] as const;
export type AvatarTier = (typeof AVATAR_TIERS)[number]['tier'];

/** Ce que chacun choisit. Les couleurs sont des positions dans les listes ci-dessus. */
export interface AvatarLook {
  base: AvatarBase;
  skin: number;
  hair: number;
  hairStyle: HairStyle;
  outfit: number;
  accessory: Accessory;
}

/** Un avatar de départ pour une silhouette (modifiable ensuite). */
export function defaultLook(base: AvatarBase): AvatarLook {
  return base === 'f'
    ? { base, skin: 1, hair: 2, hairStyle: 'long', outfit: 0, accessory: 'none' }
    : { base, skin: 1, hair: 1, hairStyle: 'short', outfit: 1, accessory: 'none' };
}

/** Le palier de l'avatar pour un niveau : 1 (niveaux 1-2), 2 (3-4), 3 (5-7), 4 (8 et plus). */
export function tierOf(level: number): AvatarTier {
  let result: AvatarTier = 1;
  for (const item of AVATAR_TIERS) {
    if (level >= item.level) {
      result = item.tier;
    }
  }
  return result;
}

export function accessoryLevel(accessory: Accessory): number {
  return ACCESSORIES.find((item) => item.id === accessory)?.level ?? 1;
}

/** L'accessoire porté : celui choisi s'il est débloqué à ce niveau, sinon aucun. */
export function wornAccessory(look: AvatarLook, level: number): Accessory {
  return level >= accessoryLevel(look.accessory) ? look.accessory : 'none';
}

/** Le prochain déblocage (palier ou accessoire) après ce niveau, ou null quand tout est débloqué. */
export function nextUnlock(level: number): { level: number; label: string } | null {
  const unlocks = [
    ...AVATAR_TIERS.filter((item) => item.level > 1).map((item) => ({ level: item.level, label: item.outfit.toLowerCase() })),
    ...ACCESSORIES.filter((item) => item.level > 1).map((item) => ({ level: item.level, label: item.label.toLowerCase() })),
  ].sort((a, b) => a.level - b.level);
  return unlocks.find((item) => item.level > level) ?? null;
}

function isIndex(value: unknown, length: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < length;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((option) => option === value);
}

/** Relit un avatar venu de la base ; undefined s'il est abîmé (la personne garde alors sa pastille). */
export function decodeLook(value: unknown): AvatarLook | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  const body = value as Record<string, unknown>;
  const base = oneOf(body.base, AVATAR_BASES);
  const hairStyle = oneOf(body.hairStyle, HAIR_STYLES);
  const accessory = oneOf(
    body.accessory,
    ACCESSORIES.map((item) => item.id),
  );
  if (
    base === undefined ||
    hairStyle === undefined ||
    accessory === undefined ||
    !isIndex(body.skin, SKIN_TONES.length) ||
    !isIndex(body.hair, HAIR_COLORS.length) ||
    !isIndex(body.outfit, OUTFIT_COLORS.length)
  ) {
    return undefined;
  }
  return { base, skin: body.skin, hair: body.hair, hairStyle, outfit: body.outfit, accessory };
}
