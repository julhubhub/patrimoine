// Formulaire d'un compte : passage des champs saisis (texte) au compte enregistré, avec les vérifications.
import { isDateKey, TEXT_LIMITS } from '../../data/codec';
import { parseAmountInput, formatAmountInput } from '../../domain/money';
import type { MonthKey } from '../../domain/month';
import type { Account, AccountType, Liquidity } from '../../domain/types';

/** Types de comptes qui peuvent contenir des actions de l'employeur. */
export const EMPLOYER_STOCK_TYPES: readonly AccountType[] = ['employee_savings', 'stock_account', 'pea'];

/** Les champs du formulaire, tels que saisis. */
export interface AccountDraft {
  name: string;
  institution: string;
  type: AccountType;
  ownerId: string;
  contribution: string;
  lockedUntil: string;
  /** « auto » : la disponibilité du type de compte. */
  liquidity: Liquidity | 'auto';
  employerStock: boolean;
  closed: boolean;
  closedFrom: MonthKey;
}

export type AccountErrors = Partial<Record<'name' | 'institution' | 'contribution' | 'lockedUntil', string>>;

/** Champs pré-remplis : ceux du compte modifié, ou des valeurs de départ pour un nouveau compte. */
export function draftFromAccount(account: Account | null, defaults: { ownerId: string; month: MonthKey }): AccountDraft {
  return {
    name: account?.name ?? '',
    institution: account?.institution ?? '',
    type: account?.type ?? 'savings',
    ownerId: account?.ownerId ?? defaults.ownerId,
    contribution: account?.monthlyContribution === undefined ? '' : formatAmountInput(account.monthlyContribution),
    lockedUntil: account?.lockedUntil ?? '',
    liquidity: account?.liquidity ?? 'auto',
    employerStock: account?.employerStock ?? false,
    closed: account?.closedFrom !== undefined,
    closedFrom: account?.closedFrom ?? defaults.month,
  };
}

/** Le compte à enregistrer, ou les erreurs à corriger (une par champ). */
export function accountFromDraft(draft: AccountDraft, id: string): { account: Account } | { errors: AccountErrors } {
  const errors: AccountErrors = {};
  const name = draft.name.trim();
  if (name === '') {
    errors.name = 'Donnez un nom au compte.';
  } else if (name.length > TEXT_LIMITS.name) {
    errors.name = `${TEXT_LIMITS.name} caractères au plus.`;
  }
  const institution = draft.institution.trim();
  if (institution.length > TEXT_LIMITS.name) {
    errors.institution = `${TEXT_LIMITS.name} caractères au plus.`;
  }
  let contribution: number | undefined;
  if (draft.contribution.trim() !== '') {
    const amount = parseAmountInput(draft.contribution);
    if (amount === null || amount < 0) {
      errors.contribution = 'Indiquez un montant positif en euros, par exemple 100 ou 99,50.';
    } else if (amount > 0) {
      contribution = amount;
    }
  }
  const lockedUntil = draft.lockedUntil.trim();
  if (lockedUntil !== '' && !isDateKey(lockedUntil)) {
    errors.lockedUntil = 'Date invalide.';
  }
  if (Object.keys(errors).length > 0) {
    return { errors };
  }
  const account: Account = { id, name, type: draft.type, ownerId: draft.ownerId };
  if (institution !== '') {
    account.institution = institution;
  }
  if (lockedUntil !== '') {
    account.lockedUntil = lockedUntil;
  }
  if (draft.liquidity !== 'auto') {
    account.liquidity = draft.liquidity;
  }
  if (contribution !== undefined) {
    account.monthlyContribution = contribution;
  }
  // La case n'est proposée que pour ces types : un ancien choix ne survit pas à un changement de type.
  if (draft.employerStock && EMPLOYER_STOCK_TYPES.includes(draft.type)) {
    account.employerStock = true;
  }
  if (draft.closed) {
    account.closedFrom = draft.closedFrom;
  }
  return { account };
}
