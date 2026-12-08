// Analyse de Claude : vérification de sa réponse (texte non fiable, comme tout ce qui vient de l'extérieur).
// Le texte de la demande envoyée à Claude est construit dans src/domain/analysisPrompt.ts.
import { CERTAINTIES, type AnalysisResult, type AnalysisTone, type Verdict } from './types';

const TONES: readonly AnalysisTone[] = ['good', 'watch', 'act'];
const VERDICTS: readonly Verdict[] = ['keep', 'strengthen', 'watch', 'reduce'];

/** Longueurs maximales acceptées : au-delà, le texte est coupé. */
export const ANALYSIS_LIMITS = {
  conviction: 600,
  summary: 1500,
  title: 120,
  detail: 700,
  points: 8,
  verdicts: 40,
  actions: 6,
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Texte nettoyé et coupé à la longueur maximale ; undefined si ce n'est pas un texte non vide. */
export function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  if (text === '') {
    return undefined;
  }
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function listOf<T>(value: unknown, max: number, read: (item: Record<string, unknown>) => T | undefined): T[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const items: T[] = [];
  for (const item of value) {
    const parsed = isRecord(item) ? read(item) : undefined;
    if (parsed !== undefined) {
      items.push(parsed);
    }
    if (items.length === max) {
      break;
    }
  }
  return items;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((option) => option === value);
}

/**
 * Vérifie une analyse (réponse de Claude ou document de la base).
 * Les éléments mal formés sont écartés un par un ; sans résumé lisible, l'analyse entière est refusée (null).
 * @param accountIds comptes connus : un verdict sur un compte inconnu est écarté.
 */
export function parseAnalysisResult(value: unknown, accountIds?: ReadonlySet<string>): AnalysisResult | null {
  if (!isRecord(value)) {
    return null;
  }
  const summary = cleanText(value.summary, ANALYSIS_LIMITS.summary);
  if (summary === undefined) {
    return null;
  }
  const conviction = cleanText(value.conviction, ANALYSIS_LIMITS.conviction);
  return {
    ...(conviction === undefined ? {} : { conviction }),
    summary,
    points: listOf(value.points, ANALYSIS_LIMITS.points, (item) => {
      const title = cleanText(item.title, ANALYSIS_LIMITS.title);
      const detail = cleanText(item.detail, ANALYSIS_LIMITS.detail) ?? '';
      const tone = oneOf(item.tone, TONES) ?? 'watch';
      return title === undefined ? undefined : { title, detail, tone };
    }),
    verdicts: listOf(value.verdicts, ANALYSIS_LIMITS.verdicts, (item) => {
      const accountId = typeof item.accountId === 'string' ? item.accountId : undefined;
      const verdict = oneOf(item.verdict, VERDICTS);
      const reason = cleanText(item.reason, ANALYSIS_LIMITS.detail) ?? '';
      if (accountId === undefined || verdict === undefined) {
        return undefined;
      }
      if (accountIds !== undefined && !accountIds.has(accountId)) {
        return undefined;
      }
      return { accountId, verdict, reason };
    }),
    actions: listOf(value.actions, ANALYSIS_LIMITS.actions, (item) => {
      const title = cleanText(item.title, ANALYSIS_LIMITS.title);
      const detail = cleanText(item.detail, ANALYSIS_LIMITS.detail) ?? '';
      const certainty = oneOf(item.certainty, CERTAINTIES);
      const caveat = cleanText(item.caveat, ANALYSIS_LIMITS.detail);
      if (title === undefined) {
        return undefined;
      }
      return {
        title,
        detail,
        ...(certainty === undefined ? {} : { certainty }),
        ...(caveat === undefined ? {} : { caveat }),
      };
    }),
  };
}
