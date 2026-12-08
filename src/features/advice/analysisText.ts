// Analyse de Claude : ce qu'on dit à la personne quand la demande échoue.
// Les codes viennent de la capacité « sample » de la page Claude (contrat 0.2.103) : on lit le code, jamais le message.
import { hasErrorCode } from '../../data/claudeRuntime';
import type { ActionResponse, AnalysisRecord } from '../../domain/types';

/** Code ajouté par l'application : Claude a répondu, mais sans résumé lisible. */
export const UNREADABLE = 'unreadable';

export interface AnalysisFailure {
  message: string;
  /** Vrai quand réessayer ne sert à rien dans cette page ouverte : le bouton est retiré. */
  permanent: boolean;
}

/** Codes qui veulent dire « Claude n'est pas utilisable ici » : on retire le bouton, sans réessayer. */
const UNAVAILABLE = ['sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];

/** Le message à afficher, ou null quand la personne a elle-même arrêté la demande. */
export function analysisFailure(error: unknown): AnalysisFailure | null {
  const code = hasErrorCode(error) ? error.code : 'unknown';
  if (code === 'cancelled') {
    return null;
  }
  if (code === 'not_granted') {
    return {
      message:
        'Cette page n’a pas l’autorisation d’utiliser Claude. Rechargez la page : elle vous redemandera l’autorisation au prochain essai.',
      permanent: true,
    };
  }
  if (UNAVAILABLE.includes(code)) {
    return { message: 'L’avis de Claude n’est pas disponible avec ce compte ou dans cette page.', permanent: true };
  }
  switch (code) {
    case 'rate_limited':
      return {
        message:
          'Limite d’utilisation de Claude atteinte pour le moment (elle arrive vite avec un compte gratuit). Réessayez plus tard.',
        permanent: false,
      };
    case 'session_expired':
      return { message: 'Votre connexion à Claude a expiré : reconnectez-vous à claude.ai, puis réessayez.', permanent: false };
    case 'refused':
      return {
        message: 'Claude a refusé de répondre à cette demande. Réessayez plus tard ; si cela se répète, rien ne sert d’insister.',
        permanent: false,
      };
    case 'prompt_too_large':
      return { message: 'Il y a trop de données à envoyer à Claude d’un coup.', permanent: false };
    case 'invalid_json':
    case 'empty_completion':
    case UNREADABLE:
      return { message: 'La réponse de Claude était incomplète ou illisible. Réessayez.', permanent: false };
    default:
      return {
        message: 'Claude ne répond pas pour le moment (connexion ou service indisponible). Réessayez dans un instant.',
        permanent: false,
      };
  }
}

const dayFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** « le 7 décembre 2026 », ou null si la date enregistrée est absente ou abîmée. */
export function askedOnText(createdAt: string): string | null {
  const date = new Date(createdAt);
  if (createdAt === '' || Number.isNaN(date.getTime())) {
    return null;
  }
  // « 1er décembre », pas « 1 décembre ».
  const text = dayFormatter.format(date).replace(/^1 /, '1er ');
  return `le ${text}`;
}

/**
 * L'avis avec la réponse à sa priorité n° index (null : réponse retirée).
 * Le tableau des réponses suit l'ordre des priorités ; sans aucune réponse, il disparaît.
 */
export function withResponse(record: AnalysisRecord, index: number, response: ActionResponse | null): AnalysisRecord {
  const count = record.result.actions.length;
  if (index < 0 || index >= count) {
    return record;
  }
  const responses = Array.from({ length: count }, (_, position) => record.responses?.[position] ?? null);
  responses[index] = response;
  const { responses: _previous, ...rest } = record;
  return responses.some((item) => item !== null) ? { ...rest, responses } : rest;
}
