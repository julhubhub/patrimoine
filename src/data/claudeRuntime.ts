// Types des outils que la page Claude prête à l'application (contrat 0.2.103), limités à ce qu'on utilise.
// Référence : skill « artifact-capabilities », fichiers claude.d.ts, db.d.ts, user.d.ts et sample.d.ts.
// Ces outils n'existent que dans la page publiée sur claude.ai : en local, l'application utilise les données de démo.

/** Erreur renvoyée par la base : toujours lire `code`, jamais `message` (en anglais, pour les développeurs). */
export interface DbError {
  code: string;
  message: string;
}

export interface DbSnapshotMetadata {
  /** Vrai si la copie vient d'une visite précédente ou n'est pas encore confirmée par la base. */
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export interface DbDocumentSnapshot {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  metadata: DbSnapshotMetadata;
}

export interface DbQuerySnapshot {
  docs: DbDocumentSnapshot[];
  metadata: DbSnapshotMetadata;
}

export interface DbDocumentRef {
  /** Écrit le document entier (le crée s'il n'existe pas). */
  set(data: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
}

export interface DbCollectionRef {
  doc(id: string): DbDocumentRef;
  /** Abonnement : appelé avec l'état actuel, puis à chaque changement. Renvoie la fonction de désabonnement. */
  onSnapshot(next: (snapshot: DbQuerySnapshot) => void, error?: (error: DbError) => void): () => void;
}

export interface ClaudeDb {
  collection(path: string): DbCollectionRef;
}

export interface ClaudeUser {
  /** true / false, ou null quand la page ne sait pas (null ne veut pas dire « non »). */
  can(capability: string): Promise<boolean | null>;
  /**
   * Jeton anonyme et stable de la personne qui regarde (« u_… »), ou null si elle n'est pas connectée.
   * Seul ce jeton peut être enregistré, jamais un nom ni un e-mail.
   */
  id?(): Promise<string | null>;
}

/** Réponse de Claude. */
export interface SampleResult {
  text: string;
  /** Vrai si la réponse a été coupée (trop longue). */
  truncated: boolean;
}

export interface SampleOptions {
  onText?: (update: { text: string; delta: string }) => void;
  signal?: AbortSignal;
  modelTier?: 'quick' | 'default' | 'complex';
  cache?: boolean;
}

/** Erreur renvoyée par Claude : un objet simple, pas une Error. */
export interface SampleError {
  code: string;
  message: string;
  text?: string;
}

export interface ClaudeSample {
  (input: string, options?: SampleOptions): Promise<SampleResult>;
  json(input: string, options?: SampleOptions): Promise<unknown>;
}

export interface ClaudeRuntime {
  use(name: 'db'): Promise<ClaudeDb | null>;
  use(name: 'user'): Promise<ClaudeUser | null>;
  use(name: 'sample'): Promise<ClaudeSample | null>;
}

declare global {
  interface Window {
    /** Présent seulement dans une page Claude. */
    claude?: ClaudeRuntime;
  }
}

/** Les outils de la page Claude, ou undefined en dehors de claude.ai. */
export function getClaudeRuntime(): ClaudeRuntime | undefined {
  return typeof window === 'undefined' ? undefined : window.claude;
}

/** Vrai si la valeur ressemble à une erreur de la base ou de Claude ({code, message}). */
export function hasErrorCode(value: unknown): value is { code: string; message?: unknown; text?: unknown } {
  return typeof value === 'object' && value !== null && typeof (value as { code?: unknown }).code === 'string';
}
