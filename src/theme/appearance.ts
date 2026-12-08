// Apparence choisie par chaque personne : palette de couleurs et mode clair / sombre.
// Le choix est retenu dans le navigateur (localStorage), donc sur chaque appareil séparément.

export type PaletteId = 'slate' | 'gold' | 'ocean' | 'forest' | 'night' | 'lagoon' | 'dawn' | 'neon';
export type ColorMode = 'auto' | 'light' | 'dark';

export interface Appearance {
  palette: PaletteId;
  mode: ColorMode;
}

export interface PaletteOption {
  id: PaletteId;
  label: string;
  description: string;
}

/** Palettes proposées, dans l'ordre du menu. Chacune a son bloc dans themes.css (vérifié par les tests). */
export const PALETTES: readonly PaletteOption[] = [
  { id: 'slate', label: 'Ardoise', description: 'Gris neutre' },
  { id: 'gold', label: 'Noir & or', description: 'Touches dorées' },
  { id: 'ocean', label: 'Océan', description: 'Bleu profond' },
  { id: 'forest', label: 'Forêt', description: "Vert d'origine" },
  // Ambiances « jeu » : plus colorées, avec une lueur en dégradé.
  { id: 'night', label: 'Nuit d’aventure', description: 'Indigo et violet' },
  { id: 'lagoon', label: 'Lagon', description: 'Turquoise et corail' },
  { id: 'dawn', label: 'Aurore', description: 'Rose et pêche' },
  { id: 'neon', label: 'Néon', description: 'Vert électrique' },
];

const MODES: readonly ColorMode[] = ['auto', 'light', 'dark'];

export const DEFAULT_APPEARANCE: Appearance = { palette: 'slate', mode: 'auto' };

const STORAGE_KEY = 'patrimoine.appearance';

/** Ce dont on a besoin du stockage du navigateur (remplaçable dans les tests). */
export type AppearanceStore = Pick<Storage, 'getItem' | 'setItem'>;

// Accéder à localStorage peut lui-même échouer (navigation privée, données de site bloquées) :
// on passe donc une fonction, appelée à l'intérieur du try.
const browserStore = (): AppearanceStore => window.localStorage;

/** Lit un choix enregistré. Une valeur absente, abîmée ou inconnue revient au réglage par défaut. */
export function parseAppearance(raw: string | null): Appearance {
  if (raw === null) {
    return DEFAULT_APPEARANCE;
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    // Texte illisible (modifié à la main, ou écrit par une autre version) : réglage par défaut.
    return DEFAULT_APPEARANCE;
  }
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_APPEARANCE;
  }
  const { palette, mode } = value as Record<string, unknown>;
  const knownPalette = PALETTES.find((option) => option.id === palette)?.id;
  const knownMode = MODES.find((option) => option === mode);
  return {
    palette: knownPalette ?? DEFAULT_APPEARANCE.palette,
    mode: knownMode ?? DEFAULT_APPEARANCE.mode,
  };
}

/** Choix retenu sur cet appareil, ou le réglage par défaut si le navigateur refuse de le lire. */
export function loadAppearance(getStore: () => AppearanceStore = browserStore): Appearance {
  try {
    return parseAppearance(getStore().getItem(STORAGE_KEY));
  } catch (error) {
    console.warn('Apparence : stockage du navigateur illisible, réglage par défaut utilisé.', error);
    return DEFAULT_APPEARANCE;
  }
}

/** Retient le choix sur cet appareil. Renvoie false si le navigateur refuse de l'enregistrer. */
export function saveAppearance(appearance: Appearance, getStore: () => AppearanceStore = browserStore): boolean {
  try {
    getStore().setItem(STORAGE_KEY, JSON.stringify(appearance));
    return true;
  } catch (error) {
    console.warn("Apparence : choix non enregistré, il ne sera pas retenu à la prochaine visite.", error);
    return false;
  }
}

/** Pose le choix sur la racine de la page. « auto » laisse Claude ou l'appareil choisir clair ou sombre. */
export function applyAppearance(root: HTMLElement, appearance: Appearance): void {
  root.dataset.palette = appearance.palette;
  if (appearance.mode === 'auto') {
    delete root.dataset.mode;
  } else {
    root.dataset.mode = appearance.mode;
  }
}
