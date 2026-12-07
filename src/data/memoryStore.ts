// Source de données en mémoire : données de démonstration, développement local et tests.
// Les modifications marchent, mais disparaissent au rechargement de la page.
import type { CollectionName, DocBody, RawData } from './codec';
import { READ_ONLY_MESSAGE, WriteError, type Access, type DocStore, type StoreState } from './store';

export interface MemoryStoreOptions {
  access?: Access;
  /** Délai avant l'arrivée des données, en millisecondes (simule un chargement lent). */
  delayMs?: number;
  /** Si présent : la connexion échoue avec ce message (simule une base injoignable). */
  failWith?: string;
}

export function createMemoryStore(initial: RawData, options: MemoryStoreOptions = {}): DocStore {
  const access = options.access ?? 'write';
  let raw = initial;
  let state: StoreState = { status: 'loading' };
  let started = false;
  const listeners = new Set<() => void>();

  function setState(next: StoreState) {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  }

  function start() {
    started = true;
    setTimeout(() => {
      if (options.failWith !== undefined) {
        setState({ status: 'error', message: options.failWith, canRetry: true });
      } else {
        setState({ status: 'ready', raw, access, outdated: false });
      }
    }, options.delayMs ?? 0);
  }

  function change(collection: CollectionName, apply: (docs: Map<string, unknown>) => void) {
    if (access === 'read') {
      return Promise.reject(new WriteError('read_only', READ_ONLY_MESSAGE));
    }
    const docs = new Map(raw[collection]);
    apply(docs);
    raw = { ...raw, [collection]: docs };
    if (state.status === 'ready') {
      setState({ ...state, raw });
    }
    return Promise.resolve();
  }

  return {
    kind: 'demo',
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
      start();
    },
    put(collection, id, body: DocBody) {
      // Copie : une modification de l'objet après coup ne doit pas changer ce qui est « enregistré ».
      return change(collection, (docs) => docs.set(id, structuredClone(body)));
    },
    remove(collection, id) {
      return change(collection, (docs) => docs.delete(id));
    },
  };
}
