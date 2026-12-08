// Ce que tous les écrans partagent : les données lues, les écritures possibles et le droit d'écrire.
import { createContext, useContext } from 'react';
import type { Actions } from '../data/actions';
import type { ClaudeSample } from '../data/claudeRuntime';
import type { RawData } from '../data/codec';
import type { AppData, Household } from '../domain/types';

export interface AppContextValue {
  data: AppData;
  /** Les mêmes données, prêtes pour les calculs du patrimoine. */
  household: Household;
  /** Documents bruts (pour effacer toute la base). */
  raw: RawData;
  actions: Actions;
  /** Faux en lecture seule : les boutons de modification sont masqués. */
  canWrite: boolean;
  /** Vrai pour les données fictives de démonstration. */
  isDemo: boolean;
  /** Appel à Claude, ou null s'il n'est pas disponible ici (démo, refus, compte sans accès). */
  sample: ClaudeSample | null;
  /** Date du jour (fixée au chargement, pour que tous les écrans parlent du même mois). */
  today: Date;
  /** Vrai quand les montants sont masqués (bouton « œil » de la barre du haut). */
  amountsHidden: boolean;
  /** Jeton anonyme du compte claude.ai qui regarde ; null s'il est inconnu (démo, hors connexion). */
  viewerId: string | null;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (value === null) {
    throw new Error('useApp doit être utilisé à l’intérieur de AppContext.Provider.');
  }
  return value;
}
