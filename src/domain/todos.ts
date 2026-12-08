// « Il vous manque » : ce qui reste à compléter dans l'espace d'une personne, en plus de ses quêtes
// (comptes, versements du mois, plan d'épargne, année de naissance). Rien n'est stocké : tout se recalcule.
import { personDoneAt } from './checkin';
import type { GameState } from './game';
import type { MonthKey } from './month';
import { isClosedAt } from './networth';
import { isInvestedType, type AppData } from './types';

export type Todo =
  /** Aucun compte à son nom : rien à mettre à jour, rien à gagner. */
  | { kind: 'accounts' }
  /** Partie du bilan validée, mais des versements manquent : son effort ne peut pas être compté. */
  | { kind: 'contributions'; month: MonthKey; count: number }
  /** Pas d'épargne prévue au budget : les quêtes « plan » ne peuvent pas être jouées. */
  | { kind: 'plan' }
  /** Année de naissance absente : les conseils restent généraux. */
  | { kind: 'birthYear' };

/** Ses comptes ouverts ce mois-là, et combien ont déjà un solde dans le bilan du mois. */
export function partProgress(data: AppData, personId: string, month: MonthKey): { updated: number; total: number } {
  const record = data.months.find((item) => item.month === month);
  const accounts = data.accounts.filter((account) => account.ownerId === personId && !isClosedAt(account, month));
  const updated = accounts.filter((account) => record !== undefined && Object.hasOwn(record.balances, account.id));
  return { updated: updated.length, total: accounts.length };
}

/** Ce qui manque à une personne pour le mois en jeu, du plus utile au moins utile. */
export function todosOf(data: AppData, game: GameState, personId: string, month: MonthKey): Todo[] {
  const person = data.settings?.people.find((item) => item.id === personId);
  if (person === undefined) {
    return [];
  }
  const todos: Todo[] = [];
  const accounts = data.accounts.filter((account) => account.ownerId === personId && !isClosedAt(account, month));
  if (accounts.length === 0) {
    todos.push({ kind: 'accounts' });
  }
  const record = data.months.find((item) => item.month === month);
  if (record !== undefined && personDoneAt(record, personId) !== null) {
    const count = accounts.filter(
      (account) =>
        isInvestedType(account.type) &&
        Object.hasOwn(record.balances, account.id) &&
        !Object.hasOwn(record.contributions ?? {}, account.id),
    ).length;
    if (count > 0) {
      todos.push({ kind: 'contributions', month, count });
    }
  }
  if (accounts.length > 0 && (game.players.find((player) => player.personId === personId)?.plan ?? 0) <= 0) {
    todos.push({ kind: 'plan' });
  }
  if (person.birthYear === undefined) {
    todos.push({ kind: 'birthYear' });
  }
  return todos;
}
