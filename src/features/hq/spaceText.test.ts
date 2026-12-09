import { describe, expect, it } from 'vitest';
import type { QuestItem } from '../../domain/questBoard';
import { questLink, shortMonth, spaceXpText, todoView, trailTitle } from './spaceText';

const quest = (overrides: Partial<QuestItem>): QuestItem => ({
  id: 'q',
  source: 'routine',
  title: 'Mettre à jour ses comptes',
  personIds: ['p1'],
  xp: 150,
  status: 'open',
  ...overrides,
});

describe('espace : textes', () => {
  it('écrit les mois en court et le titre de la frise', () => {
    expect(['2026-01', '2026-06', '2026-07', '2026-08', '2026-12'].map(shortMonth)).toEqual([
      'janv.',
      'juin',
      'juil.',
      'août',
      'déc.',
    ]);
    expect(trailTitle(5, '2026-11')).toBe('Mois 5 sur 6 : novembre');
    expect(trailTitle(1, '2026-11', 2)).toBe('Mois 1 sur 2 : novembre');
  });

  it('mène chaque quête à jouer au bon écran, la partie du bilan comprise', () => {
    expect(questLink(quest({}), '2026-11', 'p2')).toEqual({ label: 'Mettre à jour', page: 'bilan', param: '2026-11', sub: 'p2' });
    expect(questLink(quest({ source: 'claude' }), '2026-11', 'p1')).toEqual({ label: 'Répondre', page: 'conseils' });
    expect(questLink(quest({ source: 'boss' }), '2026-11', 'p1')?.page).toBe('objectifs');
    expect(questLink(quest({ source: 'duo' }), '2026-11', 'p1')).toBeNull();
    expect(questLink(quest({ source: 'bonus', id: 'note' }), '2026-11', 'p1')).toEqual({
      label: 'Expliquer',
      page: 'bilan',
      param: '2026-11',
      sub: 'p1',
    });
    expect(questLink(quest({ source: 'bonus', id: 'calm' }), '2026-11', 'p1')).toBeNull();
    expect(questLink(quest({ status: 'done' }), '2026-11', 'p1')).toBeNull();
  });

  it('donne à chaque manque son bouton', () => {
    expect(todoView({ kind: 'contributions', month: '2026-11', count: 2 }, 'p1')).toMatchObject({
      title: 'Indiquer vos 2 versements',
      link: { page: 'bilan', param: '2026-11', sub: 'p1' },
    });
    expect(todoView({ kind: 'birthYear' }, 'p1').link.page).toBe('reglages');
    expect(todoView({ kind: 'plan' }, 'p1').link.page).toBe('budget');
  });

  it('dit « chacun » pour une quête du foyer', () => {
    expect(spaceXpText(quest({ personIds: ['p1', 'p2'], xp: 100 }), 2)).toBe('+100 XP chacun');
    expect(spaceXpText(quest({}), 2)).toBe('+150 XP');
  });
});
