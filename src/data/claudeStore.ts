// Source de données branchée sur la base de la page Claude (capacité « db »).
// Règles suivies (db.d.ts du skill artifact-capabilities) :
// - un abonnement par collection, ouvert une seule fois, et un minuteur de 10 s sur le chargement ;
// - une écriture à la fois par document ; « unavailable » est réessayé une fois après un court délai aléatoire ;
// - une écriture bien formée refusée avec « invalid_argument », alors que le droit d'écrire est inconnu,
//   veut dire « pas le droit d'écrire » : l'application passe en lecture seule pour la visite.
import { COLLECTIONS, emptyRaw, type CollectionName, type DocBody, type RawData } from './codec';
import { hasErrorCode, type ClaudeDb, type ClaudeRuntime, type ClaudeUser } from './claudeRuntime';
import { READ_ONLY_MESSAGE, WriteError, type Access, type DocStore, type StoreState } from './store';

export interface ClaudeStoreOptions {
  /** Délai d'attente de la base avant de prévenir, en millisecondes. */
  timeoutMs?: number;
  /** Délai avant de réessayer une écriture, en millisecondes (aléatoire par défaut). */
  retryDelay?: () => number;
}

export const OUTSIDE_CLAUDE_MESSAGE =
  'Cette page doit être ouverte depuis claude.ai, connecté à votre compte : c’est là que vivent vos données.';
export const DB_UNAVAILABLE_MESSAGE =
  'La base de données de la page n’est pas accessible. Vérifiez que vous êtes connecté à votre compte Claude, puis rouvrez la page.';
export const TIMEOUT_MESSAGE =
  'La base ne répond pas pour l’instant. La page continue d’essayer toute seule ; vérifiez votre connexion.';
const UNEXPECTED_MESSAGE = 'Connexion à la base impossible : erreur inattendue.';

/** Message et possibilité de réessayer, pour une erreur de lecture de la base. */
export function loadErrorMessage(code: string): { message: string; canRetry: boolean } {
  switch (code) {
    case 'not_granted':
    case 'capability_disabled':
    case 'capability_removed':
      return { message: DB_UNAVAILABLE_MESSAGE, canRetry: false };
    case 'revoked':
      return { message: 'La connexion à la base a été perdue. Rouvrez la page pour réessayer.', canRetry: false };
    case 'resource_exhausted':
      return { message: 'La base reçoit trop de demandes. Réessayez dans un instant.', canRetry: true };
    case 'invalid_argument':
    case 'transform_error':
      return { message: 'La base a refusé la lecture des données (erreur de l’application).', canRetry: false };
    default:
      // « unavailable » et tout code inconnu : problème passager.
      return { message: 'La base est momentanément indisponible.', canRetry: true };
  }
}

/** Erreur d'écriture à afficher, pour un code de la base. */
export function writeFailure(code: string): WriteError {
  switch (code) {
    case 'invalid_argument':
    case 'transform_error':
      return new WriteError(code, 'La base a refusé cet enregistrement (erreur de l’application). Rien n’a été modifié.');
    case 'resource_exhausted':
      return new WriteError(code, 'Trop d’enregistrements d’un coup : patientez quelques secondes, puis réessayez.');
    case 'quota_exceeded':
      return new WriteError(code, 'La base de la page est pleine : supprimez d’anciennes données avant d’en ajouter.');
    case 'revoked':
    case 'not_granted':
    case 'capability_disabled':
    case 'capability_removed':
      return new WriteError(code, 'La connexion à la base a été perdue : rouvrez la page, puis réessayez.');
    default:
      return new WriteError('unavailable', 'La base ne répond pas. Vérifiez votre connexion, puis réessayez.');
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Qui regarde la page : sans réponse, l'application marche quand même (chacun choisit son espace à la main).
async function readViewerId(user: ClaudeUser | null): Promise<string | null> {
  if (user?.id === undefined) {
    return null;
  }
  try {
    return await user.id();
  } catch (error) {
    console.warn('Compte claude.ai non reconnu : chacun choisira son espace à la main.', error);
    return null;
  }
}

export function createClaudeStore(runtime: ClaudeRuntime | undefined, options: ClaudeStoreOptions = {}): DocStore {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const retryDelay = options.retryDelay ?? (() => 300 + Math.random() * 700);
  const listeners = new Set<() => void>();
  // Une file par document : chaque écriture attend la fin de la précédente.
  const queues = new Map<string, Promise<void>>();
  let state: StoreState = { status: 'loading' };
  let started = false;
  let db: ClaudeDb | null = null;
  let access: Access = 'unknown';
  let viewerId: string | null = null;
  let raw: RawData = emptyRaw();
  let delivered = new Set<CollectionName>();
  let fresh = new Set<CollectionName>();
  let outdated = false;
  let unsubscribes: (() => void)[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Numéro d'abonnement : les réponses d'un ancien abonnement sont ignorées.
  let generation = 0;

  function setState(next: StoreState) {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  }

  function publish() {
    if (delivered.size === COLLECTIONS.length) {
      setState({ status: 'ready', raw, access, outdated, viewerId });
    }
  }

  function stopListening() {
    generation += 1;
    clearTimeout(timer);
    for (const unsubscribe of unsubscribes) {
      unsubscribe();
    }
    unsubscribes = [];
  }

  function fail(code: string) {
    stopListening();
    const { message, canRetry } = loadErrorMessage(code);
    setState({ status: 'error', message, canRetry });
  }

  function listen(database: ClaudeDb) {
    stopListening();
    const current = generation;
    raw = emptyRaw();
    delivered = new Set();
    fresh = new Set();
    outdated = false;
    timer = setTimeout(() => {
      if (current !== generation) {
        return;
      }
      if (delivered.size < COLLECTIONS.length) {
        // Les abonnements restent ouverts : si la base répond plus tard, les données s'affichent.
        setState({ status: 'error', message: TIMEOUT_MESSAGE, canRetry: false });
      } else {
        outdated = true;
        publish();
      }
    }, timeoutMs);
    for (const name of COLLECTIONS) {
      const unsubscribe = database.collection(name).onSnapshot(
        (snapshot) => {
          if (current !== generation) {
            return;
          }
          const docs = new Map<string, unknown>();
          for (const doc of snapshot.docs) {
            if (doc.exists) {
              docs.set(doc.id, doc.data());
            }
          }
          raw = { ...raw, [name]: docs };
          delivered.add(name);
          if (!snapshot.metadata.fromCache) {
            fresh.add(name);
          }
          if (fresh.size === COLLECTIONS.length) {
            clearTimeout(timer);
            outdated = false;
          }
          publish();
        },
        (error) => {
          if (current === generation) {
            fail(error.code);
          }
        },
      );
      unsubscribes.push(unsubscribe);
    }
  }

  async function connect() {
    if (runtime === undefined) {
      setState({ status: 'error', message: OUTSIDE_CLAUDE_MESSAGE, canRetry: false });
      return;
    }
    const [database, user] = await Promise.all([runtime.use('db'), runtime.use('user')]);
    if (database === null) {
      setState({ status: 'error', message: DB_UNAVAILABLE_MESSAGE, canRetry: false });
      return;
    }
    // null = la page ne sait pas : on laisse les boutons, et la base tranchera à la première écriture.
    const canWrite = user === null ? null : await user.can('data.write');
    access = canWrite === true ? 'write' : canWrite === false ? 'read' : 'unknown';
    viewerId = await readViewerId(user);
    db = database;
    listen(database);
  }

  function start() {
    started = true;
    connect().catch((error: unknown) => {
      console.error('Connexion à la base de la page impossible.', error);
      setState({ status: 'error', message: UNEXPECTED_MESSAGE, canRetry: true });
    });
  }

  function toWriteError(error: unknown): WriteError {
    const code = hasErrorCode(error) ? error.code : 'unknown';
    if (!hasErrorCode(error)) {
      console.error('Écriture dans la base : erreur inattendue.', error);
    }
    if (code === 'invalid_argument' && access === 'unknown') {
      access = 'read';
      if (state.status === 'ready') {
        setState({ ...state, access });
      }
      return new WriteError('read_only', READ_ONLY_MESSAGE);
    }
    return writeFailure(code);
  }

  function enqueue(path: string, task: () => Promise<void>): Promise<void> {
    // L'échec d'une écriture précédente est déjà signalé à qui l'a demandée : la suivante part quand même.
    const previous = queues.get(path) ?? Promise.resolve();
    const next = previous.then(task, task);
    queues.set(path, next);
    const cleanUp = () => {
      if (queues.get(path) === next) {
        queues.delete(path);
      }
    };
    next.then(cleanUp, cleanUp);
    return next;
  }

  function write(collection: CollectionName, id: string, run: (database: ClaudeDb) => Promise<void>) {
    if (db === null) {
      return Promise.reject(new WriteError('unavailable', 'La base n’est pas encore connectée. Patientez, puis réessayez.'));
    }
    if (access === 'read') {
      return Promise.reject(new WriteError('read_only', READ_ONLY_MESSAGE));
    }
    const database = db;
    return enqueue(`${collection}/${id}`, async () => {
      try {
        await run(database);
      } catch (error) {
        if (!(hasErrorCode(error) && error.code === 'unavailable')) {
          throw toWriteError(error);
        }
        // Problème passager : un seul nouvel essai, après un court délai aléatoire.
        await wait(retryDelay());
        try {
          await run(database);
        } catch (second) {
          throw toWriteError(second);
        }
      }
    });
  }

  return {
    kind: 'claude',
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      if (!started) {
        start();
      }
      return () => {
        listeners.delete(listener);
      };
    },
    retry() {
      setState({ status: 'loading' });
      if (db === null) {
        start();
      } else {
        listen(db);
      }
    },
    put(collection, id, body: DocBody) {
      return write(collection, id, (database) => database.collection(collection).doc(id).set(body));
    },
    remove(collection, id) {
      return write(collection, id, (database) => database.collection(collection).doc(id).delete());
    },
  };
}
