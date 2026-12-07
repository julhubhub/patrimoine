// Les écritures de l'application, une fonction par geste (enregistrer un compte, un bilan…).
// Chaque fonction prépare le document (codec.ts) et le confie à la source de données.
import type { MonthKey } from '../domain/month';
import type { Account, AnalysisRecord, BudgetLine, Goal, HouseholdSettings, MonthRecord } from '../domain/types';
import {
  COLLECTIONS,
  encodeAccount,
  encodeAnalysis,
  encodeBudgetLine,
  encodeGoal,
  encodeMonth,
  encodeSettings,
  SETTINGS_ID,
  type CollectionName,
  type DocBody,
  type RawData,
} from './codec';
import type { DocStore } from './store';

/** Une écriture à faire, pour les enregistrements en série (import, effacement). */
export interface PendingWrite {
  collection: CollectionName;
  id: string;
  /** Contenu à écrire, ou null pour supprimer le document. */
  body: DocBody | null;
}

export interface Actions {
  saveSettings(settings: HouseholdSettings): Promise<void>;
  saveAccount(account: Account): Promise<void>;
  saveMonth(record: MonthRecord): Promise<void>;
  deleteMonth(month: MonthKey): Promise<void>;
  saveBudgetLine(line: BudgetLine): Promise<void>;
  deleteBudgetLine(id: string): Promise<void>;
  saveGoal(goal: Goal): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  saveAnalysis(record: AnalysisRecord): Promise<void>;
  /**
   * Fait les écritures une par une, dans l'ordre, en signalant l'avancement.
   * S'arrête à la première erreur (celles déjà faites restent faites).
   */
  writeAll(writes: readonly PendingWrite[], onProgress?: (done: number, total: number) => void): Promise<void>;
}

/** Les suppressions qui vident toute la base. */
export function eraseAllWrites(raw: RawData): PendingWrite[] {
  return COLLECTIONS.flatMap((collection) => [...raw[collection].keys()].map((id) => ({ collection, id, body: null })));
}

export function createActions(store: DocStore): Actions {
  return {
    saveSettings: (settings) => store.put('settings', SETTINGS_ID, encodeSettings(settings)),
    saveAccount: (account) => store.put('accounts', account.id, encodeAccount(account)),
    saveMonth: (record) => store.put('months', record.month, encodeMonth(record)),
    deleteMonth: (month) => store.remove('months', month),
    saveBudgetLine: (line) => store.put('budget', line.id, encodeBudgetLine(line)),
    deleteBudgetLine: (id) => store.remove('budget', id),
    saveGoal: (goal) => store.put('goals', goal.id, encodeGoal(goal)),
    deleteGoal: (id) => store.remove('goals', id),
    saveAnalysis: (record) => store.put('analyses', record.month, encodeAnalysis(record)),
    async writeAll(writes, onProgress) {
      let done = 0;
      onProgress?.(done, writes.length);
      for (const write of writes) {
        // Une écriture à la fois : la base le demande, et l'avancement reste exact.
        await (write.body === null
          ? store.remove(write.collection, write.id)
          : store.put(write.collection, write.id, write.body));
        done += 1;
        onProgress?.(done, writes.length);
      }
    },
  };
}
