import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLLECTIONS } from './codec';
import type {
  ClaudeDb,
  ClaudeRuntime,
  ClaudeUser,
  DbDocumentSnapshot,
  DbError,
  DbQuerySnapshot,
} from './claudeRuntime';
import { createClaudeStore, DB_UNAVAILABLE_MESSAGE, OUTSIDE_CLAUDE_MESSAGE, TIMEOUT_MESSAGE } from './claudeStore';
import { READ_ONLY_MESSAGE, type DocStore, type StoreState } from './store';

type Body = Record<string, unknown>;
interface Listener {
  next: (snapshot: DbQuerySnapshot) => void;
  error?: (error: DbError) => void;
}

// Fausse base : imite le comportement décrit dans db.d.ts (abonnements, écritures, erreurs à la demande).
class FakeDb implements ClaudeDb {
  readonly docs = new Map<string, Map<string, Body>>();
  readonly listeners = new Map<string, Set<Listener>>();
  readonly writes: string[] = [];
  /** Codes d'erreur des prochaines tentatives d'écriture (une par tentative). */
  failures: string[] = [];
  autoDeliver = true;
  fromCache = false;
  /** Si présent, chaque écriture attend cette promesse avant d'aboutir. */
  gate: Promise<void> | null = null;

  collection(path: string) {
    return {
      doc: (id: string) => ({
        set: (body: Body) => this.write(path, id, () => this.collectionDocs(path).set(id, structuredClone(body))),
        delete: () => this.write(path, id, () => this.collectionDocs(path).delete(id)),
      }),
      onSnapshot: (next: Listener['next'], error?: Listener['error']) => {
        const listener = { next, error };
        const set = this.listeners.get(path) ?? new Set<Listener>();
        set.add(listener);
        this.listeners.set(path, set);
        if (this.autoDeliver) {
          queueMicrotask(() => {
            if (set.has(listener)) {
              next(this.snapshot(path));
            }
          });
        }
        return () => {
          set.delete(listener);
        };
      },
    };
  }

  collectionDocs(path: string) {
    const docs = this.docs.get(path) ?? new Map<string, Body>();
    this.docs.set(path, docs);
    return docs;
  }

  snapshot(path: string): DbQuerySnapshot {
    const docs: DbDocumentSnapshot[] = [...this.collectionDocs(path)].map(([id, body]) => ({
      id,
      exists: true,
      data: () => body,
      metadata: { fromCache: this.fromCache, hasPendingWrites: false },
    }));
    return { docs, metadata: { fromCache: this.fromCache, hasPendingWrites: false } };
  }

  deliver(path: string) {
    for (const listener of this.listeners.get(path) ?? []) {
      listener.next(this.snapshot(path));
    }
  }

  deliverAll() {
    for (const path of COLLECTIONS) {
      this.deliver(path);
    }
  }

  fail(path: string, code: string) {
    for (const listener of this.listeners.get(path) ?? []) {
      listener.error?.({ code, message: code });
    }
  }

  private async write(path: string, id: string, apply: () => void) {
    this.writes.push(`${path}/${id}`);
    if (this.gate !== null) {
      await this.gate;
    }
    const code = this.failures.shift();
    if (code !== undefined) {
      throw { code, message: code } satisfies DbError;
    }
    apply();
    this.deliver(path);
  }

  activeListeners() {
    return [...this.listeners.values()].reduce((sum, set) => sum + set.size, 0);
  }
}

function runtimeWith(db: ClaudeDb | null, canWrite: boolean | null, id?: () => Promise<string | null>): ClaudeRuntime {
  const user: ClaudeUser = { can: () => Promise.resolve(canWrite), ...(id === undefined ? {} : { id }) };
  const use = (name: string) => Promise.resolve(name === 'db' ? db : name === 'user' ? user : null);
  return { use } as unknown as ClaudeRuntime;
}

// Ouvre la source et attend que les promesses en cours soient traitées.
async function open(store: DocStore): Promise<() => StoreState> {
  store.subscribe(() => undefined);
  await flush();
  return () => store.getState();
}

async function flush() {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
  }
}

afterEach(() => {
  vi.useRealTimers();
});

describe('connexion', () => {
  it('devient prête quand chaque collection a répondu', async () => {
    const db = new FakeDb();
    db.collectionDocs('accounts').set('a1', { name: 'Livret A', type: 'savings', ownerId: 'p1' });
    const state = await open(createClaudeStore(runtimeWith(db, true)));
    const current = state();
    expect(current.status).toBe('ready');
    if (current.status === 'ready') {
      expect(current.access).toBe('write');
      expect(current.outdated).toBe(false);
      expect(current.raw.accounts.get('a1')).toEqual({ name: 'Livret A', type: 'savings', ownerId: 'p1' });
    }
    expect(db.activeListeners()).toBe(COLLECTIONS.length);
  });

  it('prévient quand la page est ouverte en dehors de claude.ai', async () => {
    const state = await open(createClaudeStore(undefined));
    expect(state()).toEqual({ status: 'error', message: OUTSIDE_CLAUDE_MESSAGE, canRetry: false });
  });

  it('transmet le jeton anonyme de la personne qui regarde, sans bloquer s’il manque', async () => {
    const known = await open(createClaudeStore(runtimeWith(new FakeDb(), true, () => Promise.resolve('u_abc'))));
    expect(known()).toMatchObject({ status: 'ready', viewerId: 'u_abc' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken = await open(createClaudeStore(runtimeWith(new FakeDb(), true, () => Promise.reject(new Error('x')))));
    expect(broken()).toMatchObject({ status: 'ready', viewerId: null });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('prévient quand la base n’est pas accessible', async () => {
    const state = await open(createClaudeStore(runtimeWith(null, true)));
    expect(state()).toEqual({ status: 'error', message: DB_UNAVAILABLE_MESSAGE, canRetry: false });
  });

  it('passe en lecture seule quand la page le dit, sans rien envoyer à la base', async () => {
    const db = new FakeDb();
    const store = createClaudeStore(runtimeWith(db, false));
    const state = await open(store);
    expect(state()).toMatchObject({ status: 'ready', access: 'read' });
    await expect(store.put('accounts', 'a1', { name: 'X' })).rejects.toThrow(READ_ONLY_MESSAGE);
    expect(db.writes).toEqual([]);
  });

  it('attend 10 secondes, prévient, puis affiche les données si elles finissent par arriver', async () => {
    vi.useFakeTimers();
    const db = new FakeDb();
    db.autoDeliver = false;
    const state = await open(createClaudeStore(runtimeWith(db, true)));
    expect(state().status).toBe('loading');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(state()).toEqual({ status: 'error', message: TIMEOUT_MESSAGE, canRetry: false });
    db.deliverAll();
    expect(state().status).toBe('ready');
  });

  it('signale des données peut-être pas à jour tant que seule la copie locale répond', async () => {
    vi.useFakeTimers();
    const db = new FakeDb();
    db.fromCache = true;
    const state = await open(createClaudeStore(runtimeWith(db, true)));
    expect(state()).toMatchObject({ status: 'ready', outdated: false });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(state()).toMatchObject({ status: 'ready', outdated: true });
    db.fromCache = false;
    db.deliverAll();
    expect(state()).toMatchObject({ status: 'ready', outdated: false });
  });

  it('s’arrête sur une erreur d’abonnement, puis se réabonne avec « Réessayer »', async () => {
    const db = new FakeDb();
    const store = createClaudeStore(runtimeWith(db, true));
    const state = await open(store);
    db.fail('months', 'resource_exhausted');
    expect(state()).toMatchObject({ status: 'error', canRetry: true });
    expect(db.activeListeners()).toBe(0);
    store.retry();
    await flush();
    expect(state().status).toBe('ready');
    expect(db.activeListeners()).toBe(COLLECTIONS.length);
  });
});

describe('écritures', () => {
  it('écrit le document, qui revient ensuite par l’abonnement', async () => {
    const db = new FakeDb();
    const store = createClaudeStore(runtimeWith(db, true));
    const state = await open(store);
    await store.put('goals', 'g1', { name: 'Voyage' });
    const current = state();
    expect(current.status === 'ready' && current.raw.goals.get('g1')).toEqual({ name: 'Voyage' });
    await store.remove('goals', 'g1');
    const after = state();
    expect(after.status === 'ready' && after.raw.goals.has('g1')).toBe(false);
  });

  it('réessaie une fois une écriture « unavailable »', async () => {
    const db = new FakeDb();
    db.failures = ['unavailable'];
    const store = createClaudeStore(runtimeWith(db, true), { retryDelay: () => 0 });
    await open(store);
    await store.put('accounts', 'a1', { name: 'X' });
    expect(db.writes).toEqual(['accounts/a1', 'accounts/a1']);
  });

  it('abandonne après le deuxième échec, avec un message clair', async () => {
    const db = new FakeDb();
    db.failures = ['unavailable', 'unavailable'];
    const store = createClaudeStore(runtimeWith(db, true), { retryDelay: () => 0 });
    await open(store);
    await expect(store.put('accounts', 'a1', { name: 'X' })).rejects.toMatchObject({ code: 'unavailable' });
    expect(db.writes).toHaveLength(2);
  });

  it('passe en lecture seule si la base refuse alors que le droit d’écrire était inconnu', async () => {
    const db = new FakeDb();
    db.failures = ['invalid_argument'];
    const store = createClaudeStore(runtimeWith(db, null));
    const state = await open(store);
    expect(state()).toMatchObject({ access: 'unknown' });
    await expect(store.put('accounts', 'a1', { name: 'X' })).rejects.toThrow(READ_ONLY_MESSAGE);
    expect(state()).toMatchObject({ status: 'ready', access: 'read' });
  });

  it('garde le droit d’écrire si la base refuse un enregistrement mal formé', async () => {
    const db = new FakeDb();
    db.failures = ['invalid_argument'];
    const store = createClaudeStore(runtimeWith(db, true));
    const state = await open(store);
    await expect(store.put('accounts', 'a1', { name: 'X' })).rejects.toMatchObject({ code: 'invalid_argument' });
    expect(state()).toMatchObject({ access: 'write' });
  });

  it('envoie les écritures d’un même document l’une après l’autre', async () => {
    const db = new FakeDb();
    let release: () => void = () => undefined;
    db.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const store = createClaudeStore(runtimeWith(db, true));
    await open(store);
    const first = store.put('months', '2026-03', { balances: { a1: 1 } });
    const second = store.put('months', '2026-03', { balances: { a1: 2 } });
    const other = store.put('months', '2026-04', { balances: {} });
    await flush();
    // La deuxième écriture du même mois attend la fin de la première ; l'autre mois part tout de suite.
    expect(db.writes).toEqual(['months/2026-03', 'months/2026-04']);
    release();
    await Promise.all([first, second, other]);
    expect(db.writes).toEqual(['months/2026-03', 'months/2026-04', 'months/2026-03']);
    expect(db.collectionDocs('months').get('2026-03')).toEqual({ balances: { a1: 2 } });
  });
});
