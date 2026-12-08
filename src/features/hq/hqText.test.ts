import { describe, expect, it } from 'vitest';
import { actionView, seasonRange, weatherOf } from './hqText';

describe('seasonRange', () => {
  it('écrit les deux semestres', () => {
    expect(seasonRange('2026-01')).toBe('janvier à juin 2026');
    expect(seasonRange('2026-07')).toBe('juillet à décembre 2026');
  });

  it('écrit le Prologue, même d’un seul mois', () => {
    expect(seasonRange('2026-11', '2026-12')).toBe('novembre à décembre 2026');
    expect(seasonRange('2026-12', '2026-12')).toBe('décembre 2026');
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
