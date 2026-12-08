import { describe, expect, it, vi } from 'vitest';
import { loadGameOn, saveGameOn, type GameStore } from './gameSetting';

function memory(initial: string | null = null): GameStore {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key, next) => {
      value = next;
    },
  };
}

describe('mode sobre', () => {
  it('affiche le jeu par défaut', () => {
    expect(loadGameOn(() => memory())).toBe(true);
  });

  it('retient le choix', () => {
    vi.stubGlobal('window', { dispatchEvent: () => true });
    const store = memory();
    expect(saveGameOn(false, () => store)).toBe(true);
    expect(loadGameOn(() => store)).toBe(false);
    saveGameOn(true, () => store);
    expect(loadGameOn(() => store)).toBe(true);
    vi.unstubAllGlobals();
  });

  it('garde le jeu si le stockage est illisible', () => {
    const broken: GameStore = {
      getItem: () => {
        throw new Error('bloqué');
      },
      setItem: () => {
        throw new Error('bloqué');
      },
    };
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('window', { dispatchEvent: () => true });
    expect(loadGameOn(() => broken)).toBe(true);
    expect(saveGameOn(false, () => broken)).toBe(false);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
