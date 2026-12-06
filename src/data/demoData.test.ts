import { describe, expect, it } from 'vitest';
import { isMonthKey } from '../domain/month';
import { summarize } from '../domain/networth';
import { ACCOUNT_TYPES } from '../domain/types';
import { demoHousehold } from './demoData';

describe('données de démonstration', () => {
  it('relient chaque compte à une personne et chaque relevé à un compte', () => {
    const personIds = new Set(demoHousehold.people.map((person) => person.id));
    const accountIds = new Set(demoHousehold.accounts.map((account) => account.id));
    expect(accountIds.size).toBe(demoHousehold.accounts.length);
    for (const account of demoHousehold.accounts) {
      expect(personIds.has(account.ownerId)).toBe(true);
      expect(ACCOUNT_TYPES).toContain(account.type);
    }
    for (const snapshot of demoHousehold.snapshots) {
      expect(accountIds.has(snapshot.accountId)).toBe(true);
      expect(isMonthKey(snapshot.month)).toBe(true);
      expect(Number.isFinite(snapshot.balance)).toBe(true);
    }
  });

  it('n’ont qu’un relevé par compte et par mois', () => {
    const keys = demoHousehold.snapshots.map((snapshot) => `${snapshot.accountId}/${snapshot.month}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('montrent les cas utiles aux écrans', () => {
    const summary = summarize(demoHousehold);
    expect(summary?.month).toBe('2026-11');
    // Un compte non mis à jour, de l'argent bloqué, et plus d'un an d'historique.
    expect(summary?.staleCount).toBeGreaterThan(0);
    expect(summary?.availability.locked).toBeGreaterThan(0);
    expect(summary?.changes.year).not.toBeNull();
  });
});
