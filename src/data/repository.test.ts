import { describe, expect, it } from 'vitest';
import { createDemoRepository, readDemoMode } from './repository';

describe('readDemoMode', () => {
  it('lit la variante dans l’adresse', () => {
    expect(readDemoMode('?demo=empty')).toBe('empty');
    expect(readDemoMode('?demo=error')).toBe('error');
    expect(readDemoMode('?demo=slow')).toBe('slow');
  });

  it('revient aux données normales sinon', () => {
    expect(readDemoMode('')).toBe('normal');
    expect(readDemoMode('?demo=autre')).toBe('normal');
  });
});

describe('createDemoRepository', () => {
  it('fournit des données fictives', async () => {
    const repository = createDemoRepository('normal');
    expect(repository.isDemo).toBe(true);
    expect((await repository.load()).accounts.length).toBeGreaterThan(0);
  });

  it('simule un foyer sans compte', async () => {
    const household = await createDemoRepository('empty').load();
    expect(household.accounts).toEqual([]);
    expect(household.snapshots).toEqual([]);
  });

  it('simule une erreur de chargement', async () => {
    await expect(createDemoRepository('error').load()).rejects.toThrow('Erreur simulée');
  });
});
