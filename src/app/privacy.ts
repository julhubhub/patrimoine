// Montants masqués : le choix est retenu dans le navigateur (localStorage), donc sur chaque appareil séparément,
// comme l'apparence. Si le navigateur refuse le stockage, les montants restent visibles et le choix vaut pour la visite.

const STORAGE_KEY = 'patrimoine.hideAmounts';

/** Ce dont on a besoin du stockage du navigateur (remplaçable dans les tests). */
export type PrivacyStore = Pick<Storage, 'getItem' | 'setItem'>;

const browserStore = (): PrivacyStore => window.localStorage;

/** Vrai si les montants ont été masqués lors d'une visite précédente sur cet appareil. */
export function loadAmountsHidden(getStore: () => PrivacyStore = browserStore): boolean {
  try {
    return getStore().getItem(STORAGE_KEY) === '1';
  } catch (error) {
    console.warn('Montants masqués : stockage du navigateur illisible, montants affichés.', error);
    return false;
  }
}

/** Retient le choix sur cet appareil. Renvoie false si le navigateur refuse de l'enregistrer. */
export function saveAmountsHidden(hidden: boolean, getStore: () => PrivacyStore = browserStore): boolean {
  try {
    getStore().setItem(STORAGE_KEY, hidden ? '1' : '0');
    return true;
  } catch (error) {
    console.warn('Montants masqués : choix non enregistré, il ne sera pas retenu à la prochaine visite.', error);
    return false;
  }
}
