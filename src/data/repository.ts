// Point d'accès unique aux données : les écrans ne savent pas d'où viennent les chiffres.
// À l'étape 4, une version branchée sur la base de la page Claude remplacera la démonstration.
import type { Household } from '../domain/types';
import { demoHousehold } from './demoData';

export interface HouseholdRepository {
  /** Vrai pour les données fictives : un bandeau le signale à l'écran. */
  readonly isDemo: boolean;
  load(): Promise<Household>;
}

/** Variantes de démonstration, choisies avec « ?demo=… » dans l'adresse, pour tester chaque état de l'écran. */
export type DemoMode = 'normal' | 'empty' | 'error' | 'slow';

export function readDemoMode(search: string): DemoMode {
  const mode = new URLSearchParams(search).get('demo');
  return mode === 'empty' || mode === 'error' || mode === 'slow' ? mode : 'normal';
}

const SLOW_DELAY_MS = 2000;

export function createDemoRepository(mode: DemoMode): HouseholdRepository {
  return {
    isDemo: true,
    async load() {
      if (mode === 'slow') {
        await new Promise((resolve) => setTimeout(resolve, SLOW_DELAY_MS));
      }
      if (mode === 'error') {
        throw new Error('Erreur simulée : les données de démonstration sont volontairement indisponibles.');
      }
      if (mode === 'empty') {
        return { people: demoHousehold.people, accounts: [], snapshots: [] };
      }
      return demoHousehold;
    },
  };
}

/** Le dépôt de données utilisé par l'application. */
export function getRepository(): HouseholdRepository {
  return createDemoRepository(readDemoMode(window.location.search));
}
