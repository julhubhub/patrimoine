import { describe, expect, it } from 'vitest';
import { decodeAppData } from './codec';
import { createDemoStore, readDemoVariant } from './source';

function tick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function ready(variant: Parameters<typeof createDemoStore>[0]) {
  const store = createDemoStore(variant);
  store.subscribe(() => undefined);
  await tick();
  return store.getState();
}

describe('readDemoVariant', () => {
  it('lit la variante dans l’adresse', () => {
    expect(readDemoVariant('?demo=empty')).toBe('empty');
    expect(readDemoVariant('?demo=new')).toBe('new');
    expect(readDemoVariant('?demo=readonly')).toBe('readonly');
  });

  it('revient aux données normales sinon', () => {
    expect(readDemoVariant('')).toBe('normal');
    expect(readDemoVariant('?demo=autre')).toBe('normal');
  });
});

describe('createDemoStore', () => {
  it('fournit le foyer fictif', async () => {
    const state = await ready('normal');
    expect(state.status).toBe('ready');
    if (state.status === 'ready') {
      expect(decodeAppData(state.raw).data.accounts.length).toBeGreaterThan(0);
    }
  });

  it('simule un foyer sans compte, puis un tout premier lancement', async () => {
    const empty = await ready('empty');
    const fresh = await ready('new');
    if (empty.status !== 'ready' || fresh.status !== 'ready') {
      throw new Error('données attendues');
    }
    expect(decodeAppData(empty.raw).data).toMatchObject({ accounts: [], months: [], budget: [] });
    expect(decodeAppData(empty.raw).data.settings).not.toBeNull();
    expect(decodeAppData(fresh.raw).data.settings).toBeNull();
  });

  it('simule une erreur et la lecture seule', async () => {
    expect(await ready('error')).toMatchObject({ status: 'error', canRetry: true });
    expect(await ready('readonly')).toMatchObject({ status: 'ready', access: 'read' });
  });
});
