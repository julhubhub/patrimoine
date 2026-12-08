import { describe, expect, it } from 'vitest';
import { ANALYSIS_LIMITS, cleanText, parseAnalysisResult } from './analysis';

describe('cleanText', () => {
  it('retire les espaces autour et coupe un texte trop long', () => {
    expect(cleanText('  Bonjour  ', 20)).toBe('Bonjour');
    expect(cleanText('abcdefghij', 5)).toBe('abcd…');
    expect(cleanText('   ', 5)).toBeUndefined();
    expect(cleanText(12, 5)).toBeUndefined();
  });
});

describe('parseAnalysisResult', () => {
  const accounts = new Set(['a1', 'a2']);

  it('garde une réponse bien formée', () => {
    const value = {
      summary: 'Mois solide.',
      points: [{ title: 'Épargne', detail: '+800 €', tone: 'good' }],
      verdicts: [{ accountId: 'a1', verdict: 'strengthen', reason: 'Rendement correct.' }],
      actions: [{ title: 'Ouvrir un PEA', detail: 'Pour lancer le compteur fiscal.' }],
    };
    expect(parseAnalysisResult(value, accounts)).toEqual(value);
  });

  it('garde la conviction, la certitude et la réserve de chaque priorité', () => {
    const value = {
      conviction: '  Investissez chaque mois, sans attendre.  ',
      summary: 'Mois solide.',
      actions: [
        { title: 'Ouvrir un PEA', detail: 'Pour prendre date.', certainty: 'high', caveat: 'Sauf achat dans 2 ans.' },
        { title: 'Alléger', detail: '', certainty: 'certain à 200 %', caveat: '   ' },
      ],
    };
    expect(parseAnalysisResult(value)).toEqual({
      conviction: 'Investissez chaque mois, sans attendre.',
      summary: 'Mois solide.',
      points: [],
      verdicts: [],
      actions: [
        { title: 'Ouvrir un PEA', detail: 'Pour prendre date.', certainty: 'high', caveat: 'Sauf achat dans 2 ans.' },
        { title: 'Alléger', detail: '' },
      ],
    });
    expect(parseAnalysisResult({ summary: 'Ok', conviction: 42 })).not.toHaveProperty('conviction');
  });

  it('refuse une réponse sans résumé', () => {
    expect(parseAnalysisResult({ points: [] })).toBeNull();
    expect(parseAnalysisResult('texte')).toBeNull();
    expect(parseAnalysisResult(null)).toBeNull();
  });

  it('écarte les éléments abîmés un par un', () => {
    const result = parseAnalysisResult(
      {
        summary: 'Ok',
        points: [{ title: '' }, { title: 'Ton inconnu', tone: 'rouge' }, 'texte'],
        verdicts: [
          { accountId: 'inconnu', verdict: 'keep' },
          { accountId: 'a2', verdict: 'vendre tout' },
          { accountId: 'a2', verdict: 'watch' },
        ],
        actions: 'aucune',
      },
      accounts,
    );
    expect(result).toEqual({
      summary: 'Ok',
      points: [{ title: 'Ton inconnu', detail: '', tone: 'watch' }],
      verdicts: [{ accountId: 'a2', verdict: 'watch', reason: '' }],
      actions: [],
    });
  });

  it('limite le nombre d’éléments', () => {
    const many = Array.from({ length: 20 }, (_, index) => ({ title: `Point ${index}` }));
    expect(parseAnalysisResult({ summary: 'Ok', points: many, actions: many })).toMatchObject({
      points: { length: ANALYSIS_LIMITS.points },
      actions: { length: ANALYSIS_LIMITS.actions },
    });
  });
});
