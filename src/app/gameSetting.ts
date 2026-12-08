// Mode sobre : le jeu (onglet Aventure, carte du mois après le bilan) peut être coupé.
// Le choix est retenu dans le navigateur, donc sur chaque appareil : chacun décide pour soi.
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'patrimoine.sober';
const CHANGE_EVENT = 'patrimoine:sober';

export type GameStore = Pick<Storage, 'getItem' | 'setItem'>;

const browserStore = (): GameStore => window.localStorage;

/** Vrai si le jeu est affiché (par défaut) ; faux en mode sobre. */
export function loadGameOn(getStore: () => GameStore = browserStore): boolean {
  try {
    return getStore().getItem(STORAGE_KEY) !== '1';
  } catch (error) {
    console.warn('Mode sobre : stockage du navigateur illisible, jeu affiché.', error);
    return true;
  }
}

/** Retient le choix sur cet appareil. Renvoie false si le navigateur refuse de l'enregistrer. */
export function saveGameOn(on: boolean, getStore: () => GameStore = browserStore): boolean {
  let saved = true;
  try {
    getStore().setItem(STORAGE_KEY, on ? '0' : '1');
  } catch (error) {
    console.warn('Mode sobre : choix non enregistré, il ne sera pas retenu à la prochaine visite.', error);
    saved = false;
  }
  current = on;
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return saved;
}

let current: boolean | null = null;

function subscribe(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

function snapshot(): boolean {
  if (current === null) {
    current = loadGameOn();
  }
  return current;
}

/** Le jeu est-il affiché sur cet appareil ? Mis à jour dès que le choix change. */
export function useGameOn(): boolean {
  return useSyncExternalStore(subscribe, snapshot);
}
