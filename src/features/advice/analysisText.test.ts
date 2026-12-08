import { describe, expect, it } from 'vitest';
import type { AnalysisRecord } from '../../domain/types';
import { analysisFailure, askedOnText, UNREADABLE, withResponse } from './analysisText';

describe('analysisFailure', () => {
  it('reste silencieux quand la personne arrête la demande', () => {
    expect(analysisFailure({ code: 'cancelled', message: 'aborted' })).toBeNull();
  });

  it('retire le bouton quand Claude n’est pas autorisé ou pas disponible', () => {
    expect(analysisFailure({ code: 'not_granted', message: '' })).toMatchObject({ permanent: true });
    expect(analysisFailure({ code: 'not_granted', message: '' })?.message).toContain('Rechargez la page');
    for (const code of ['sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']) {
      expect(analysisFailure({ code, message: '' })).toEqual({
        message: 'L’avis de Claude n’est pas disponible avec ce compte ou dans cette page.',
        permanent: true,
      });
    }
  });

  it('garde le bouton pour un problème passager', () => {
    expect(analysisFailure({ code: 'rate_limited', message: '' })).toMatchObject({ permanent: false });
    expect(analysisFailure({ code: 'rate_limited', message: '' })?.message).toContain('Limite d’utilisation');
    expect(analysisFailure({ code: 'session_expired', message: '' })?.message).toContain('reconnectez-vous');
    expect(analysisFailure({ code: 'refused', message: '' })?.message).toContain('refusé');
  });

  it('propose de réessayer après une réponse illisible', () => {
    for (const code of ['invalid_json', 'empty_completion', UNREADABLE]) {
      expect(analysisFailure({ code, message: '' })).toEqual({
        message: 'La réponse de Claude était incomplète ou illisible. Réessayez.',
        permanent: false,
      });
    }
  });

  it('traite une erreur inconnue comme un problème de connexion', () => {
    expect(analysisFailure(new Error('réseau'))?.message).toContain('Claude ne répond pas');
    expect(analysisFailure({ code: 'upstream_error', message: '' })).toMatchObject({ permanent: false });
  });
});

describe('askedOnText', () => {
  it('écrit le jour de la demande en toutes lettres', () => {
    expect(askedOnText('2026-12-07T10:30:00.000Z')).toBe('le 7 décembre 2026');
    expect(askedOnText('2026-12-01T10:30:00.000Z')).toBe('le 1er décembre 2026');
  });

  it('ne dit rien d’une date absente ou abîmée', () => {
    expect(askedOnText('')).toBeNull();
    expect(askedOnText('hier')).toBeNull();
  });
});

describe('withResponse', () => {
  const record: AnalysisRecord = {
    month: '2026-11',
    createdAt: '',
    result: {
      summary: 'Ok',
      points: [],
      verdicts: [],
      actions: [
        { title: 'A', detail: '' },
        { title: 'B', detail: '' },
        { title: 'C', detail: '' },
      ],
    },
  };

  it('range la réponse à sa place, dans l’ordre des priorités', () => {
    expect(withResponse(record, 1, 'declined').responses).toEqual([null, 'declined', null]);
    const twice = withResponse(withResponse(record, 1, 'declined'), 0, 'done');
    expect(twice.responses).toEqual(['done', 'declined', null]);
  });

  it('retire le tableau quand plus aucune réponse n’est donnée', () => {
    const answered = withResponse(record, 2, 'later');
    expect(withResponse(answered, 2, null)).toEqual(record);
    expect(withResponse(answered, 2, null)).not.toHaveProperty('responses');
  });

  it('ignore une priorité qui n’existe pas', () => {
    expect(withResponse(record, 5, 'done')).toBe(record);
  });
});
