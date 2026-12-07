// Passage des données enregistrées (bilans mensuels) aux données de calcul du patrimoine (relevés).
import type { AppData, Household, Snapshot } from './types';

/** Les données de calcul du patrimoine, tirées des réglages, des comptes et des bilans mensuels. */
export function toHousehold(data: Pick<AppData, 'settings' | 'accounts' | 'months'>): Household {
  const snapshots: Snapshot[] = [];
  for (const record of data.months) {
    for (const [accountId, balance] of Object.entries(record.balances)) {
      snapshots.push({ accountId, month: record.month, balance });
    }
  }
  return { people: data.settings?.people ?? [], accounts: data.accounts, snapshots };
}

/** Nom affiché d'une personne, ou « ? » si elle est inconnue (compte rattaché à une personne supprimée). */
export function personName(data: Pick<AppData, 'settings'>, personId: string): string {
  return data.settings?.people.find((person) => person.id === personId)?.name ?? '?';
}
