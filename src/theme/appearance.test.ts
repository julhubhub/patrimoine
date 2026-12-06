import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_APPEARANCE,
  loadAppearance,
  parseAppearance,
  saveAppearance,
  type AppearanceStore,
} from './appearance';

// Faux stockage en mémoire, à la place du localStorage du navigateur.
function memoryStore(): AppearanceStore & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('parseAppearance', () => {
  it('donne le réglage par défaut quand rien n’est enregistré', () => {
    expect(parseAppearance(null)).toEqual({ palette: 'slate', mode: 'auto' });
  });

  it('relit un choix valide', () => {
    expect(parseAppearance('{"palette":"gold","mode":"dark"}')).toEqual({ palette: 'gold', mode: 'dark' });
  });

  it('remplace seulement la partie inconnue', () => {
    expect(parseAppearance('{"palette":"rose","mode":"light"}')).toEqual({ palette: 'slate', mode: 'light' });
    expect(parseAppearance('{"palette":"ocean","mode":"nuit"}')).toEqual({ palette: 'ocean', mode: 'auto' });
  });

  it('ignore un texte abîmé ou d’un autre format', () => {
    expect(parseAppearance('{oups')).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance('null')).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance('42')).toEqual(DEFAULT_APPEARANCE);
  });
});

describe('loadAppearance et saveAppearance', () => {
  it('retrouvent le choix enregistré', () => {
    const store = memoryStore();
    expect(saveAppearance({ palette: 'forest', mode: 'light' }, () => store)).toBe(true);
    expect(loadAppearance(() => store)).toEqual({ palette: 'forest', mode: 'light' });
  });

  it('reviennent au réglage par défaut si le stockage est bloqué, sans planter', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blocked = (): AppearanceStore => {
      throw new Error('stockage bloqué');
    };
    expect(loadAppearance(blocked)).toEqual(DEFAULT_APPEARANCE);
    expect(saveAppearance({ palette: 'gold', mode: 'dark' }, blocked)).toBe(false);
    // L'échec est signalé, pas caché.
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
