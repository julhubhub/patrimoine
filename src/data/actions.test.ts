import { describe, expect, it } from 'vitest';
import { decodeAppData, emptyRaw, encodeAppData } from './codec';
import { createActions, eraseAllWrites, importWrites } from './actions';
import { demoData } from './demoData';
import { createMemoryStore } from './memoryStore';

async function openStore(raw = emptyRaw()) {
  const store = createMemoryStore(raw);
  store.subscribe(() => undefined);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const read = () => {
    const state = store.getState();
    if (state.status !== 'ready') {
      throw new Error('données attendues');
    }
    return decodeAppData(state.raw).data;
  };
  return { actions: createActions(store), read, store };
}

describe('createActions', () => {
  it('enregistre puis relit chaque sorte de donnée', async () => {
    const { actions, read } = await openStore();
    await actions.saveSettings(demoData.settings!);
    await actions.saveAccount(demoData.accounts[0]!);
    await actions.saveMonth(demoData.months[0]!);
    await actions.saveBudgetLine(demoData.budget[0]!);
    await actions.saveGoal(demoData.goals[0]!);
    const data = read();
    expect(data.settings).toEqual(demoData.settings);
    expect(data.accounts).toEqual([demoData.accounts[0]]);
    expect(data.months).toEqual([demoData.months[0]]);
    expect(data.budget).toEqual([demoData.budget[0]]);
    expect(data.goals).toEqual([demoData.goals[0]]);
    await actions.deleteGoal(demoData.goals[0]!.id);
    await actions.deleteBudgetLine(demoData.budget[0]!.id);
    await actions.deleteMonth(demoData.months[0]!.month);
    expect(read()).toMatchObject({ goals: [], budget: [], months: [] });
  });

  it('fait les écritures en série en signalant l’avancement', async () => {
    const { actions, read } = await openStore(encodeAppData(demoData));
    const state = encodeAppData(demoData);
    const writes = eraseAllWrites(state);
    expect(writes.at(-1)?.collection).toBe('settings');
    const progress: string[] = [];
    await actions.writeAll(writes, (done, total) => progress.push(`${done}/${total}`));
    expect(progress[0]).toBe(`0/${writes.length}`);
    expect(progress.at(-1)).toBe(`${writes.length}/${writes.length}`);
    expect(read()).toEqual(decodeAppData(emptyRaw()).data);
  });

  it('enregistre un import : comptes, puis bilans, puis réglages', async () => {
    const { actions, read } = await openStore();
    const content = { settings: demoData.settings, accounts: demoData.accounts, months: demoData.months };
    const writes = importWrites(content);
    expect(writes.map((write) => write.collection)).toEqual([
      ...demoData.accounts.map(() => 'accounts'),
      ...demoData.months.map(() => 'months'),
      'settings',
    ]);
    await actions.writeAll(writes);
    expect(read()).toMatchObject(content);
    expect(importWrites({ settings: null, accounts: [], months: [] })).toEqual([]);
  });

  it('s’arrête à la première écriture refusée', async () => {
    const store = createMemoryStore(emptyRaw(), { access: 'read' });
    store.subscribe(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const progress: number[] = [];
    await expect(
      createActions(store).writeAll(
        [
          { collection: 'goals', id: 'g1', body: { name: 'X' } },
          { collection: 'goals', id: 'g2', body: { name: 'Y' } },
        ],
        (done) => progress.push(done),
      ),
    ).rejects.toMatchObject({ code: 'read_only' });
    expect(progress).toEqual([0]);
  });
});
