import { describe, expect, it } from 'vitest';
import type { YearCap } from '../../domain/yearCap';
import { capBonusText, capSourceText, capStatus, householdCapText } from './capText';

// Les montants sortent avec des espaces insécables (fr-FR) : on les remplace par des espaces simples.
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

function cap(overrides: Partial<YearCap> = {}): YearCap {
  return {
    year: 2027,
    goal: 3600,
    custom: false,
    saved: 1000,
    expected: 900,
    through: '2027-03',
    aheadSince: '2027-02',
    points: [],
    unknown: 0,
    ...overrides,
  };
}

describe('capStatus', () => {
  it('dit l’avance et depuis quel mois, avec une flèche', () => {
    expect(capStatus(cap()).tone).toBe('ahead');
    expect(plain(capStatus(cap()).text)).toBe('▲ En avance de 100 € depuis février');
    expect(capStatus(cap({ saved: 900 })).text).toBe('▲ Pile dans le rythme depuis février');
  });

  it('dit le retard, le cap atteint, l’attente du premier bilan et l’absence de cap', () => {
    expect(plain(capStatus(cap({ saved: 700, aheadSince: null })).text)).toBe('▼ En retard de 200 € sur le rythme prévu');
    expect(capStatus(cap({ saved: 3600 })).tone).toBe('reached');
    expect(capStatus(cap({ through: null })).text).toBe('Le cap 2027 démarre avec le bilan de janvier.');
    expect(capStatus(cap({ goal: 0 })).tone).toBe('none');
  });
});

describe('textes du cap', () => {
  it('explique d’où vient le montant', () => {
    expect(plain(capSourceText(cap(), 300))).toBe('votre épargne prévue × 12 (300 € par mois)');
    expect(capSourceText(cap({ custom: true }), 300)).toBe('cap choisi par vous');
    expect(capSourceText(cap(), 0)).toBe('aucune épargne prévue au Budget');
  });

  it('annonce le bonus, ou l’année d’entraînement', () => {
    expect(capBonusText(true, 2027, 500)).toBe('Cap tenu au bilan de décembre : +500 XP.');
    expect(capBonusText(false, 2026, 500)).toBe(
      'Cette année sert d’entraînement : le bonus de +500 XP commence avec le Cap 2027.',
    );
  });

  it('résume le foyer', () => {
    expect(plain(householdCapText({ goal: 6000, saved: 1500, expected: 1200 }))).toBe('1 500 € sur 6 000 € · ▲ 300 € d’avance');
    expect(plain(householdCapText({ goal: 6000, saved: 1000, expected: 1200 }))).toBe('1 000 € sur 6 000 € · ▼ 200 € de retard');
  });
});
