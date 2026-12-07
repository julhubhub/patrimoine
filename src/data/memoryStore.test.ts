import { describe, expect, it } from 'vitest';
import { emptyRaw } from './codec';
import { createMemoryStore } from './memoryStore';
import { READ_ONLY_MESSAGE } from './store';

function tick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('createMemoryStore', () => {
  it('fournit ses données après le chargement et prévient à chaque changement', async () => {
    const store = createMemoryStore(emptyRaw());
    let calls = 0;
    store.subscribe(() => {
      calls += 1;
    });
    expect(store.getState().status).toBe('loading');
    await tick();
    expect(store.getState()).toMatchObject({ status: 'ready', access: 'write', outdated: false });
    const body = { name: 'Voyage' };
    await store.put('goals', 'g1', body);
    // Une modification après coup de l'objet passé ne change pas ce qui est enregistré.
    body.name = 'Autre';
    const state = store.getState();
    expect(state.status === 'ready' && state.raw.goals.get('g1')).toEqual({ name: 'Voyage' });
    await store.remove('goals', 'g1');
    const after = store.getState();
    expect(after.status === 'ready' && after.raw.goals.size).toBe(0);
    expect(calls).toBe(3);
  });

  it('garde le même état tant que rien ne change', async () => {
    const store = createMemoryStore(emptyRaw());
    store.subscribe(() => undefined);
    await tick();
    expect(store.getState()).toBe(store.getState());
  });

  it('simule une base injoignable', async () => {
    const store = createMemoryStore(emptyRaw(), { failWith: 'Erreur simulée' });
    store.subscribe(() => undefined);
    await tick();
    expect(store.getState()).toEqual({ status: 'error', message: 'Erreur simulée', canRetry: true });
  });

  it('simule la lecture seule', async () => {
    const store = createMemoryStore(emptyRaw(), { access: 'read' });
    store.subscribe(() => undefined);
    await tick();
    await expect(store.put('goals', 'g1', {})).rejects.toThrow(READ_ONLY_MESSAGE);
  });
});
