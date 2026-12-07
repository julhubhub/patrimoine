import { describe, expect, it } from 'vitest';
import type { Account } from '../../domain/types';
import { accountFromDraft, draftFromAccount } from './accountDraft';

const defaults = { ownerId: 'p1', month: '2026-12' };

describe('formulaire de compte', () => {
  it('relit un compte existant sans rien perdre', () => {
    const account: Account = {
      id: 'a1',
      name: 'Plan d’actions',
      type: 'employee_savings',
      ownerId: 'p2',
      institution: 'Gestionnaire',
      lockedUntil: '2030-07-01',
      monthlyContribution: 99.5,
      employerStock: true,
      closedFrom: '2031-01',
      liquidity: 'mobilizable',
    };
    expect(accountFromDraft(draftFromAccount(account, defaults), 'a1')).toEqual({ account });
  });

  it('prépare un nouveau compte avec des valeurs de départ', () => {
    expect(draftFromAccount(null, defaults)).toMatchObject({ ownerId: 'p1', type: 'savings', closed: false, closedFrom: '2026-12' });
  });

  it('nettoie les espaces et ignore un versement nul', () => {
    const draft = { ...draftFromAccount(null, defaults), name: '  Livret A ', institution: ' ', contribution: '0' };
    expect(accountFromDraft(draft, 'new')).toEqual({ account: { id: 'new', name: 'Livret A', type: 'savings', ownerId: 'p1' } });
  });

  it('signale chaque champ à corriger', () => {
    const draft = { ...draftFromAccount(null, defaults), name: ' ', contribution: 'cent', lockedUntil: '2030-02-30x' };
    const result = accountFromDraft(draft, 'new');
    expect(result).toEqual({
      errors: {
        name: 'Donnez un nom au compte.',
        contribution: 'Indiquez un montant positif en euros, par exemple 100 ou 99,50.',
        lockedUntil: 'Date invalide.',
      },
    });
  });

  it('refuse un versement négatif', () => {
    const draft = { ...draftFromAccount(null, defaults), name: 'X', contribution: '-20' };
    expect(accountFromDraft(draft, 'new')).toHaveProperty('errors.contribution');
  });

  it('n’enregistre une disponibilité que si on en choisit une', () => {
    const draft = { ...draftFromAccount(null, defaults), name: 'Caution' };
    expect(draft.liquidity).toBe('auto');
    expect(accountFromDraft(draft, 'new')).toEqual({ account: { id: 'new', name: 'Caution', type: 'savings', ownerId: 'p1' } });
    expect(accountFromDraft({ ...draft, liquidity: 'locked' }, 'new')).toEqual({
      account: { id: 'new', name: 'Caution', type: 'savings', ownerId: 'p1', liquidity: 'locked' },
    });
  });

  it('oublie « actions de l’employeur » pour un type qui n’en contient pas', () => {
    const draft = { ...draftFromAccount(null, defaults), name: 'Livret', type: 'savings' as const, employerStock: true };
    expect(accountFromDraft(draft, 'new')).toEqual({ account: { id: 'new', name: 'Livret', type: 'savings', ownerId: 'p1' } });
  });
});
