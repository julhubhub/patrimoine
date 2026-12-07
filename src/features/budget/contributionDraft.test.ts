import { describe, expect, it } from 'vitest';
import type { Account } from '../../domain/types';
import { CONTRIBUTION_ERROR, accountsWithoutContribution, contributionFromInput, withContribution } from './contributionDraft';

describe('versement prévu saisi depuis le Budget', () => {
  it('lit un montant en euros, avec virgule ou espaces', () => {
    expect(contributionFromInput('150')).toEqual({ amount: 150 });
    expect(contributionFromInput(' 99,50 € ')).toEqual({ amount: 99.5 });
    expect(contributionFromInput('1 200')).toEqual({ amount: 1200 });
  });

  it('comprend vide ou 0 comme « plus de versement »', () => {
    expect(contributionFromInput('')).toEqual({ amount: null });
    expect(contributionFromInput('0')).toEqual({ amount: null });
  });

  it('refuse un texte ou un montant négatif', () => {
    expect(contributionFromInput('cent')).toEqual({ error: CONTRIBUTION_ERROR });
    expect(contributionFromInput('-20')).toEqual({ error: CONTRIBUTION_ERROR });
  });

  const livret: Account = { id: 'la', name: 'Livret A', type: 'savings', ownerId: 'p1', monthlyContribution: 100 };

  it('change ou retire le versement sans toucher au reste du compte', () => {
    expect(withContribution(livret, 250)).toEqual({ ...livret, monthlyContribution: 250 });
    const removed = withContribution(livret, null);
    expect(removed).toEqual({ id: 'la', name: 'Livret A', type: 'savings', ownerId: 'p1' });
    // Aucun champ « undefined » : la base n'accepte que du JSON.
    expect(Object.keys(removed)).not.toContain('monthlyContribution');
  });

  it('propose les comptes d’épargne ouverts qui n’ont pas encore de versement', () => {
    const accounts: Account[] = [
      livret,
      { id: 'pea', name: 'PEA', type: 'pea', ownerId: 'p1' },
      { id: 'cc', name: 'Compte courant', type: 'current', ownerId: 'p1' },
      { id: 'old', name: 'Ancien', type: 'savings', ownerId: 'p1', closedFrom: '2026-01' },
    ];
    const open = (account: Account) => account.closedFrom === undefined;
    expect(accountsWithoutContribution(accounts, open).map((account) => account.id)).toEqual(['pea']);
  });
});
