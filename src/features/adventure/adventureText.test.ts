import { describe, expect, it } from 'vitest';
import type { GameMonth } from '../../domain/game';
import { cardStamp, cardTitle, gainDetail, gainRows, horizonText } from './adventureText';

const plain = (text: string | null) => (text ?? '').replace(/[  ]/g, ' ');

const month: GameMonth = {
  month: '2026-11',
  source: 'checkin',
  players: [],
  allKept: true,
  gains: [
    { personId: 'p2', reason: 'savings', xp: 224, ratio: 1.12 },
    { personId: 'p1', reason: 'checkin', xp: 100 },
    { personId: 'p1', reason: 'calm', xp: 150, drop: -0.06 },
    { personId: 'p2', reason: 'checkin', xp: 100 },
    { personId: 'p1', reason: 'savings', xp: 208, ratio: 1.04 },
  ],
};

describe('textes du jeu', () => {
  it('décrit chaque gain sans montant en euros', () => {
    expect(plain(gainDetail({ personId: 'p1', reason: 'savings', xp: 208, ratio: 1.04 }))).toBe('104 % de son plan');
    expect(plain(gainDetail({ personId: 'p1', reason: 'calm', xp: 150, drop: -0.06 }))).toBe('placements -6 %, rien retiré');
    expect(gainDetail({ personId: 'p1', reason: 'streak', xp: 75, streak: 3 })).toBe('3 mois de suite');
    expect(gainDetail({ personId: 'p1', reason: 'checkin', xp: 100 })).toBeNull();
  });

  it('range les gains par nature, puis dans l’ordre des personnes', () => {
    expect(gainRows(month, ['p1', 'p2']).map((row) => `${row.reason}:${row.personId}`)).toEqual([
      'checkin:p1',
      'checkin:p2',
      'savings:p1',
      'savings:p2',
      'calm:p1',
    ]);
  });

  it('donne un titre toujours positif', () => {
    expect(cardTitle(month)).toBe('Novembre, réussi !');
    expect(cardTitle({ ...month, allKept: false })).toBe('Novembre, validé');
    expect(cardTitle({ ...month, source: 'import' })).toBe('Novembre, dans l’album');
    expect(cardStamp({ ...month, allKept: false })).toBe('⛅');
  });

  it('écrit une date proche en entier, une date lointaine par son année', () => {
    expect(horizonText('2027-03', '2026-11')).toBe('mars 2027');
    expect(horizonText('2031-06', '2026-11')).toBe('vers 2031');
  });
});
