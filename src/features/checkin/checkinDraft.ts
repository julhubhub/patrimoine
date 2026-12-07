// Formulaire du bilan : textes saisis ↔ montants, avec un message clair pour chaque case mal remplie.
import type { CheckinEntry, CheckinLine } from '../../domain/checkin';
import { formatAmountInput, parseAmountInput } from '../../domain/money';

/** Ce qui est écrit dans les deux cases d'un compte. */
export interface CheckinTexts {
  balance: string;
  contribution: string;
}

/** Cases modifiées par la personne, par compte (les autres gardent la valeur proposée). */
export type CheckinEdits = Readonly<Record<string, Partial<CheckinTexts>>>;

/** Messages d'erreur, par compte et par case. */
export type CheckinErrors = Record<string, Partial<CheckinTexts>>;

export const INVALID_AMOUNT = 'Montant non reconnu : écrivez par exemple 1250 ou 1250,50.';
export const CONTRIBUTION_WITHOUT_BALANCE = 'Indiquez aussi le solde : un versement seul ne peut pas être enregistré.';

/**
 * Textes affichés pour un compte : ceux modifiés par la personne, sinon les valeurs proposées.
 * Le versement proposé n'apparaît qu'avec un solde : seul, il ne pourrait pas être enregistré.
 */
export function textsFor(line: CheckinLine, edits: CheckinEdits): CheckinTexts {
  const edited = edits[line.account.id];
  const balance = edited?.balance ?? (line.balance === null ? '' : formatAmountInput(line.balance));
  const suggested = line.contribution === null ? '' : formatAmountInput(line.contribution);
  return { balance, contribution: edited?.contribution ?? (balance.trim() === '' ? '' : suggested) };
}

/**
 * Vrai pour un placement dont le solde n'a pas bougé alors qu'un versement est indiqué :
 * souvent un solde oublié, qui ferait croire à une perte égale au versement.
 */
export function looksForgotten(line: CheckinLine, texts: CheckinTexts): boolean {
  if (!line.invested || line.previous === null) {
    return false;
  }
  const balance = parseAmountInput(texts.balance);
  const contribution = parseAmountInput(texts.contribution);
  return (
    balance !== null &&
    contribution !== null &&
    Math.abs(contribution) >= 0.005 &&
    Math.abs(balance - line.previous.amount) < 0.005
  );
}

/** Case vide → null ; montant illisible → undefined. */
function readAmount(text: string): number | null | undefined {
  if (text.trim() === '') {
    return null;
  }
  return parseAmountInput(text) ?? undefined;
}

/**
 * Lit le formulaire. Les cases illisibles comptent comme vides dans `entries` (pour l'aperçu)
 * et sont signalées dans `errors` (l'enregistrement est alors bloqué).
 */
export function readCheckin(
  lines: readonly CheckinLine[],
  edits: CheckinEdits,
): { entries: CheckinEntry[]; errors: CheckinErrors } {
  const entries: CheckinEntry[] = [];
  const errors: CheckinErrors = {};
  for (const line of lines) {
    const texts = textsFor(line, edits);
    const lineErrors: Partial<CheckinTexts> = {};
    const balance = readAmount(texts.balance);
    if (balance === undefined) {
      lineErrors.balance = INVALID_AMOUNT;
    }
    let contribution: number | null = null;
    if (line.invested) {
      const read = readAmount(texts.contribution);
      if (read === undefined) {
        lineErrors.contribution = INVALID_AMOUNT;
      } else if (read !== null && balance === null) {
        lineErrors.contribution = CONTRIBUTION_WITHOUT_BALANCE;
      } else {
        contribution = read;
      }
    }
    if (lineErrors.balance !== undefined || lineErrors.contribution !== undefined) {
      errors[line.account.id] = lineErrors;
    }
    entries.push({ accountId: line.account.id, balance: balance ?? null, contribution });
  }
  return { entries, errors };
}
