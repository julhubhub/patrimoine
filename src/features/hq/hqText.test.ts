import { describe, expect, it } from 'vitest';
import { formatEuro } from '../../domain/money';
import { actionView, ghostText, seasonRange, weatherOf } from './hqText';

describe('seasonRange', () => {
  it('écrit les deux semestres', () => {
    expect(seasonRange('2026-01')).toBe('janvier à juin 2026');
    expect(seasonRange('2026-07')).toBe('juillet à décembre 2026');
  });
});

describe('weatherOf', () => {
  it('traduit l’effet des marchés en météo', () => {
    expect(weatherOf(600, 50_000).label).toBe('Grand beau');
    expect(weatherOf(100, 50_000).label).toBe('Éclaircies');
    expect(weatherOf(0, 50_000).label).toBe('Nuageux');
    expect(weatherOf(-100, 50_000).label).toBe('Nuageux');
    expect(weatherOf(-600, 50_000).label).toBe('Averses');
  });
});

describe('ghostText', () => {
  it('parle en mois d’épargne quand il y a un plan', () => {
    expect(ghostText({ start: '2026-01', value: 1000, gap: 900, monthsAhead: 3 })).toBe(
      '3 mois d’épargne d’avance sur votre fantôme',
    );
    expect(ghostText({ start: '2026-01', value: 1000, gap: -300, monthsAhead: -1 })).toBe(
      '1 mois d’épargne de retard sur votre fantôme',
    );
  });

  it('parle en euros sans plan ou pour un petit écart', () => {
    expect(ghostText({ start: '2026-01', value: 1000, gap: 120, monthsAhead: null })).toBe(
      `${formatEuro(120)} d’avance sur votre fantôme`,
    );
    expect(ghostText({ start: '2026-01', value: 1000, gap: -80, monthsAhead: 0 })).toBe(
      `${formatEuro(80)} de retard sur votre fantôme`,
    );
    expect(ghostText({ start: '2026-01', value: 1000, gap: 0.4, monthsAhead: 0 })).toBe(
      'Au coude-à-coude avec votre fantôme',
    );
  });
});

describe('actionView', () => {
  it('mène au bon écran avec l’XP en jeu', () => {
    expect(actionView({ kind: 'checkin', month: '2026-04', xp: 350 })).toMatchObject({
      title: 'Faire le bilan d’avril 2026',
      xp: 'jusqu’à +350 XP chacun',
      page: 'bilan',
    });
    expect(actionView({ kind: 'quest', month: '2026-03', title: 'Alléger', xp: 200 })).toMatchObject({
      title: 'Alléger',
      page: 'conseils',
    });
    expect(actionView({ kind: 'advice', count: 2 }).title).toBe('2 conseils à faire');
    expect(actionView({ kind: 'clear' }).page).toBe('aventure');
  });
});
