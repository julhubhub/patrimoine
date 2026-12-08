// Ce que l'application attend d'une source de données, qu'il s'agisse de la base de la page Claude
// (src/data/claudeStore.ts) ou des données de démonstration en mémoire (src/data/memoryStore.ts).
import type { CollectionName, DocBody, RawData } from './codec';

/** Droit d'écrire : oui, non (lecture seule), ou inconnu (on laisse essayer, la base tranchera). */
export type Access = 'write' | 'read' | 'unknown';

export type StoreState =
  | { status: 'loading' }
  | {
      status: 'error';
      message: string;
      /** Vrai si un bouton « Réessayer » a une chance de marcher. */
      canRetry: boolean;
    }
  | {
      status: 'ready';
      raw: RawData;
      access: Access;
      /** Vrai si la base ne répond pas et que les données affichées datent peut-être. */
      outdated: boolean;
      /** Jeton anonyme du compte claude.ai qui regarde (absent ou null : inconnu, par exemple en démo). */
      viewerId?: string | null;
    };

export interface DocStore {
  /** « demo » : données fictives en mémoire, rien n'est enregistré ; « claude » : base de la page. */
  readonly kind: 'demo' | 'claude';
  /** État actuel ; le même objet tant que rien ne change (pour useSyncExternalStore de React). */
  getState(): StoreState;
  /** Prévient à chaque changement d'état ; renvoie la fonction de désabonnement. */
  subscribe(listener: () => void): () => void;
  /** Relance la connexion après une erreur. */
  retry(): void;
  /** Écrit un document entier. Rejette une WriteError dont le message s'affiche tel quel. */
  put(collection: CollectionName, id: string, body: DocBody): Promise<void>;
  /** Supprime un document. Rejette une WriteError. */
  remove(collection: CollectionName, id: string): Promise<void>;
}

/** Échec d'écriture, avec un message pour l'écran. */
export class WriteError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'WriteError';
    this.code = code;
  }
}

export const READ_ONLY_MESSAGE =
  'Modification refusée : vous avez seulement le droit de lire cette page. Pour pouvoir écrire, demandez à la personne qui l’a créée de vous inviter comme « Éditeur ».';

/** Message à afficher pour une erreur d'écriture quelconque. */
export function writeErrorMessage(error: unknown): string {
  if (error instanceof WriteError) {
    return error.message;
  }
  return 'Enregistrement impossible : erreur inattendue. Réessayez ; si cela continue, signalez-le.';
}
