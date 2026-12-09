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
  encodeNote,
  encodeSettings,
  encodeWardrobe,
  SETTINGS_ID,
  type CollectionName,
  type DocBody,
  type RawData,
} from './codec';
import type { MonthNote } from '../domain/notes';
import type { Wardrobe } from '../domain/shop';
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
  /** La garde-robe d'une personne (boutique de l'avatar) : un document par personne. */
  saveWardrobe(wardrobe: Wardrobe): Promise<void>;
  /** L'explication d'une baisse : un document par mois. */
  saveNote(note: MonthNote): Promise<void>;
  deleteNote(month: MonthKey): Promise<void>;
  /**
   * Fait les écritures une par une, dans l'ordre, en signalant l'avancement.
   * S'arrête à la première erreur (celles déjà faites restent faites).
   */
  writeAll(writes: readonly PendingWrite[], onProgress?: (done: number, total: number) => void): Promise<void>;
}

/**
 * Les suppressions qui vident toute la base. Les réglages partent en dernier : tant qu'ils existent, l'écran
 * reste affiché et montre l'avancement ; leur disparition ramène au premier lancement.
 */
export function eraseAllWrites(raw: RawData): PendingWrite[] {
  return [...COLLECTIONS]
    .reverse()
    .flatMap((collection) => [...raw[collection].keys()].map((id) => ({ collection, id, body: null })));
}

/** Ce qu'un import enregistre (voir src/import/plan.ts). */
export interface ImportContent {
  settings: HouseholdSettings | null;
  accounts: readonly Account[];
  months: readonly MonthRecord[];
}

/**
 * Les écritures d'un import : les comptes, puis les bilans qui les citent, puis les réglages (nouvelles personnes).
 * Les réglages en dernier : au premier lancement, leur arrivée fait passer au tableau de bord, qui ne doit
 * s'afficher qu'une fois tout enregistré. Si l'import s'arrête en route, le relancer complète ce qui manque :
 * les identifiants des personnes et des comptes importés sont les mêmes d'un import à l'autre.
 */
export function importWrites(content: ImportContent): PendingWrite[] {
  const settings: PendingWrite[] =
    content.settings === null ? [] : [{ collection: 'settings', id: SETTINGS_ID, body: encodeSettings(content.settings) }];
  return [
    ...content.accounts.map((account): PendingWrite => ({ collection: 'accounts', id: account.id, body: encodeAccount(account) })),
    ...content.months.map((record): PendingWrite => ({ collection: 'months', id: record.month, body: encodeMonth(record) })),
    ...settings,
  ];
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
    saveWardrobe: (wardrobe) => store.put('wardrobe', wardrobe.personId, encodeWardrobe(wardrobe)),
    saveNote: (note) => store.put('notes', note.month, encodeNote(note)),
    deleteNote: (month) => store.remove('notes', month),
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
