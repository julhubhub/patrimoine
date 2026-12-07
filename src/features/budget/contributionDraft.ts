// Saisie d'un versement mensuel prévu depuis le Budget : le montant tapé devient (ou retire) le versement du compte.
import { parseAmountInput } from '../../domain/money';
import type { Account } from '../../domain/types';

export const CONTRIBUTION_ERROR = 'Indiquez un montant positif en euros, par exemple 100 ou 99,50.';

/**
 * Lit le montant tapé. Vide ou 0 : plus de versement prévu (null).
 * Un texte qui n'est pas un montant positif est refusé.
 */
export function contributionFromInput(text: string): { amount: number | null } | { error: string } {
  if (text.trim() === '') {
    return { amount: null };
  }
  const amount = parseAmountInput(text);
  if (amount === null || amount < 0) {
    return { error: CONTRIBUTION_ERROR };
  }
  return { amount: amount === 0 ? null : amount };
}

/** Le compte avec son nouveau versement (null : le champ est retiré, la base n'accepte pas « undefined »). */
export function withContribution(account: Account, amount: number | null): Account {
  const { monthlyContribution: _previous, ...rest } = account;
  return amount === null ? rest : { ...rest, monthlyContribution: amount };
}

/** Comptes auxquels on peut ajouter un versement : ouverts, hors comptes courants, sans versement prévu. */
export function accountsWithoutContribution(accounts: readonly Account[], isOpen: (account: Account) => boolean): Account[] {
  return accounts.filter(
    (account) => account.type !== 'current' && isOpen(account) && (account.monthlyContribution ?? 0) <= 0,
  );
}
