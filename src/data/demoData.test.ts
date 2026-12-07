import { describe, expect, it } from 'vitest';
import { toHousehold } from '../domain/household';
import { isMonthKey } from '../domain/month';
import { summarize } from '../domain/networth';
import { ACCOUNT_TYPES, SHARED } from '../domain/types';
import { decodeAppData, encodeAppData } from './codec';
import { demoData } from './demoData';

describe('données de démonstration', () => {
  const household = toHousehold(demoData);

  it('relient chaque compte à une personne et chaque solde à un compte', () => {
    const personIds = new Set(household.people.map((person) => person.id));
    const accountIds = new Set(household.accounts.map((account) => account.id));
    expect(accountIds.size).toBe(household.accounts.length);
    for (const account of household.accounts) {
      expect(personIds.has(account.ownerId)).toBe(true);
      expect(ACCOUNT_TYPES).toContain(account.type);
    }
    for (const snapshot of household.snapshots) {
      expect(accountIds.has(snapshot.accountId)).toBe(true);
      expect(isMonthKey(snapshot.month)).toBe(true);
      expect(Number.isFinite(snapshot.balance)).toBe(true);
    }
    for (const line of demoData.budget) {
      expect(line.owner === SHARED || personIds.has(line.owner)).toBe(true);
    }
    for (const goal of demoData.goals) {
      expect(goal.accountIds.every((id) => accountIds.has(id))).toBe(true);
    }
  });

  it('passent les contrôles de lecture de la base sans perte', () => {
    const { data, ignored } = decodeAppData(encodeAppData(demoData));
    expect(ignored).toBe(0);
    expect(data).toEqual(demoData);
  });

  it('montrent les cas utiles aux écrans', () => {
    const summary = summarize(household);
    expect(summary?.month).toBe('2026-11');
    // Un compte non mis à jour, de l'argent bloqué, et plus d'un an d'historique.
    expect(summary?.staleCount).toBeGreaterThan(0);
    expect(summary?.availability.locked).toBeGreaterThan(0);
    expect(summary?.changes.year).not.toBeNull();
    // Des mois avec versements connus, et d'autres sans (historique importé).
    expect(demoData.months.some((record) => record.contributions !== undefined)).toBe(true);
    expect(demoData.months.some((record) => record.contributions === undefined)).toBe(true);
  });
});
