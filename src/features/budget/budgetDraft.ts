// Formulaire d'une ligne de budget : passage des champs saisis (texte) à la ligne enregistrée, avec les vérifications.
import { TEXT_LIMITS } from '../../data/codec';
import { formatAmountInput, parseAmountInput } from '../../domain/money';
import { SHARED, type BudgetKind, type BudgetLine, type SplitRule } from '../../domain/types';

/** Les champs du formulaire, tels que saisis. */
export interface BudgetDraft {
  kind: BudgetKind;
  label: string;
  amount: string;
  /** Identifiant de la personne, ou SHARED pour une ligne commune. */
  owner: string;
  split: SplitRule;
  /** Part de la première personne en pourcentage, telle que saisie (règle « parts choisies »). */
  firstShare: string;
}

export type BudgetErrors = Partial<Record<'label' | 'amount' | 'firstShare', string>>;

/** Nom d'une règle de partage, pour un foyer de `count` personnes. */
export function splitRuleName(rule: SplitRule, count: number): string {
  if (rule === 'income') {
    return 'Au prorata des revenus';
  }
  if (rule === 'custom') {
    return 'Parts choisies';
  }
  return count === 2 ? 'Moitié-moitié' : 'À parts égales';
}

/** Champs pré-remplis : ceux de la ligne modifiée, ou des valeurs de départ pour une nouvelle ligne. */
export function draftFromLine(line: BudgetLine | null, defaults: { kind: BudgetKind; owner: string }): BudgetDraft {
  return {
    kind: line?.kind ?? defaults.kind,
    label: line?.label ?? '',
    amount: line === null ? '' : formatAmountInput(line.amount),
    owner: line?.owner ?? defaults.owner,
    split: line?.split ?? 'equal',
    firstShare: formatAmountInput((line?.firstShare ?? 0.5) * 100),
  };
}

/** Part de la première personne (entre 0 et 1), ou null si le pourcentage saisi n'est pas valable. */
export function parseSharePercent(text: string): number | null {
  const percent = parseAmountInput(text.replace('%', ''));
  if (percent === null || percent < 0 || percent > 100) {
    return null;
  }
  return Math.round(percent * 100) / 10000;
}

/** La ligne à enregistrer, ou les erreurs à corriger (une par champ). */
export function lineFromDraft(draft: BudgetDraft, id: string): { line: BudgetLine } | { errors: BudgetErrors } {
  const errors: BudgetErrors = {};
  const label = draft.label.trim();
  if (label === '') {
    errors.label = 'Donnez un nom à la ligne.';
  } else if (label.length > TEXT_LIMITS.label) {
    errors.label = `${TEXT_LIMITS.label} caractères au plus.`;
  }
  const amount = parseAmountInput(draft.amount);
  if (amount === null || amount < 0) {
    errors.amount = 'Indiquez un montant par mois en euros, par exemple 85 ou 9,99.';
  }
  // Une ligne personnelle ne garde pas l'ancienne règle de partage : elle ne servirait plus.
  let split: SplitRule = 'equal';
  let firstShare = 0.5;
  if (draft.owner === SHARED) {
    split = draft.split;
    if (split === 'custom') {
      const share = parseSharePercent(draft.firstShare);
      if (share === null) {
        errors.firstShare = 'Indiquez une part entre 0 et 100 %.';
      } else {
        firstShare = share;
      }
    }
  }
  if (amount === null || Object.keys(errors).length > 0) {
    return { errors };
  }
  return { line: { id, kind: draft.kind, label, amount, owner: draft.owner, split, firstShare } };
}
