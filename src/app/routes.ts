// Navigation entre les écrans par l'ancre de l'adresse (« #/budget ») : pas de serveur, pas de dépendance,
// et le bouton « Retour » du navigateur fonctionne.
import { useSyncExternalStore } from 'react';

export const PAGES = ['synthese', 'bilan', 'budget', 'objectifs', 'conseils', 'aventure', 'reglages'] as const;
export type Page = (typeof PAGES)[number];

export interface Route {
  page: Page;
  /** Précision facultative (ex. le mois du bilan : « 2026-11 »). */
  param: string | null;
}

/** Lit l'ancre de l'adresse ; un écran inconnu mène à la synthèse. */
export function parseRoute(hash: string): Route {
  const [name = '', param = ''] = hash.replace(/^#\/?/, '').split('/');
  const page = PAGES.find((candidate) => candidate === name);
  if (page === undefined) {
    return { page: 'synthese', param: null };
  }
  return { page, param: param === '' ? null : decodeURIComponent(param) };
}

/** L'adresse d'un écran, pour un lien. */
export function routeHref(page: Page, param?: string): string {
  if (page === 'synthese' && param === undefined) {
    return '#/';
  }
  return param === undefined ? `#/${page}` : `#/${page}/${encodeURIComponent(param)}`;
}

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

function currentHash() {
  return window.location.hash;
}

/** L'écran demandé par l'adresse, mis à jour à chaque changement d'ancre. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, currentHash);
  return parseRoute(hash);
}
