// Formulaire d'un objectif : passage des champs saisis (texte) à l'objectif enregistré, avec les vérifications.
import { MAX_AMOUNT, TEXT_LIMITS } from '../../data/codec';
import { formatAmountInput, parseAmountInput } from '../../domain/money';
import type { MonthKey } from '../../domain/month';
import type { Goal } from '../../domain/types';

/** Les champs du formulaire, tels que saisis. */
export interface GoalDraft {
  name: string;
  target: string;
  targetMonth: MonthKey;
  accountIds: string[];
  startAmount: string;
  monthly: string;
  /** Rendement supposé, en % par an. */
  rate: string;
}

export type GoalErrors = Partial<Record<'name' | 'target' | 'targetMonth' | 'startAmount' | 'monthly' | 'rate', string>>;

/** Rendement supposé le plus élevé accepté, en % par an (en plus ou en moins) : au-delà, c'est une faute de frappe. */
export const MAX_RATE_PERCENT = 50;

/** Champs pré-remplis : ceux de l'objectif modifié, ou des valeurs de départ pour un nouvel objectif. */
export function draftFromGoal(goal: Goal | null, defaultMonth: MonthKey): GoalDraft {
  if (goal === null) {
    // Rendement à 0 % par défaut : aucun taux de marché n'est supposé à la place du foyer.
    return { name: '', target: '', targetMonth: defaultMonth, accountIds: [], startAmount: '', monthly: '', rate: '0' };
  }
  return {
    name: goal.name,
    target: formatAmountInput(goal.target),
    targetMonth: goal.targetMonth,
    accountIds: [...goal.accountIds],
    startAmount: goal.startAmount === 0 ? '' : formatAmountInput(goal.startAmount),
    monthly: formatAmountInput(goal.monthly),
    rate: formatAmountInput(goal.annualRate * 100),
  };
}

// Montant facultatif : un champ vide vaut 0.
function optionalAmount(text: string): number | null {
  return text.trim() === '' ? 0 : parseAmountInput(text);
}

function validTarget(text: string): number | null {
  const target = parseAmountInput(text);
  return target !== null && target > 0 && target <= MAX_AMOUNT ? target : null;
}

function validAmount(text: string): number | null {
  const amount = optionalAmount(text);
  return amount !== null && amount >= 0 && amount <= MAX_AMOUNT ? amount : null;
}

/** Rendement saisi en % par an (« 3 », « 1,5 », « 2 % ») : 0,03, 0,015, 0,02. Vide : 0. Null s'il n'est pas valable. */
export function parseRatePercent(text: string): number | null {
  const cleaned = text.replace('%', '').trim();
  if (cleaned === '') {
    return 0;
  }
  const percent = parseAmountInput(cleaned);
  if (percent === null || Math.abs(percent) > MAX_RATE_PERCENT) {
    return null;
  }
  return Math.round(percent * 100) / 10000;
}

/**
 * L'objectif à enregistrer, ou les erreurs à corriger (une par champ).
 * `now` : le mois en cours (la date visée ne peut pas être passée) ;
 * `accountIds` : les comptes proposés dans le formulaire (un compte clôturé ou supprimé est retiré).
 */
export function goalFromDraft(
  draft: GoalDraft,
  id: string,
  options: { now: MonthKey; accountIds: readonly string[] },
): { goal: Goal } | { errors: GoalErrors } {
  const errors: GoalErrors = {};
  const name = draft.name.trim();
  if (name === '') {
    errors.name = 'Donnez un nom à l’objectif.';
  } else if (name.length > TEXT_LIMITS.name) {
    errors.name = `${TEXT_LIMITS.name} caractères au plus.`;
  }
  const target = validTarget(draft.target);
  if (target === null) {
    errors.target = 'Indiquez le montant visé en euros, par exemple 15000.';
  }
  if (draft.targetMonth < options.now) {
    errors.targetMonth = 'Choisissez le mois en cours ou un mois à venir.';
  }
  const startAmount = validAmount(draft.startAmount);
  if (startAmount === null) {
    errors.startAmount = 'Indiquez un montant en euros, ou laissez vide.';
  }
  const monthly = validAmount(draft.monthly);
  if (monthly === null) {
    errors.monthly = 'Indiquez un versement par mois en euros, par exemple 150, ou laissez vide.';
  }
  const annualRate = parseRatePercent(draft.rate);
  if (annualRate === null) {
    errors.rate = `Indiquez un pourcentage entre -${MAX_RATE_PERCENT} et ${MAX_RATE_PERCENT}, par exemple 2, ou 0.`;
  }
  if (target === null || startAmount === null || monthly === null || annualRate === null || Object.keys(errors).length > 0) {
    return { errors };
  }
  const offered = new Set(options.accountIds);
  return {
    goal: {
      id,
      name,
      target,
      targetMonth: draft.targetMonth,
      accountIds: draft.accountIds.filter((accountId) => offered.has(accountId)),
      startAmount,
      monthly,
      annualRate,
    },
  };
}

/**
 * L'objectif tel que saisi, pour l'aperçu en direct : un champ facultatif mal rempli compte pour 0.
 * Null tant que le montant visé n'est pas valable.
 */
export function previewGoal(draft: GoalDraft): Goal | null {
  const target = validTarget(draft.target);
  if (target === null) {
    return null;
  }
  return {
    id: 'apercu',
    name: draft.name.trim(),
    target,
    targetMonth: draft.targetMonth,
    accountIds: draft.accountIds,
    startAmount: validAmount(draft.startAmount) ?? 0,
    monthly: validAmount(draft.monthly) ?? 0,
    annualRate: parseRatePercent(draft.rate) ?? 0,
  };
}
