import { describe, expect, it } from 'vitest';
import { formatEuro } from '../../domain/money';
import type { QuestItem } from '../../domain/questBoard';
import { progressRatio, progressText, quarterRange, questIcon, xpText } from './questText';

const base: QuestItem = { id: 'x', source: 'advice', title: 'T', personIds: ['p1', 'p2'], xp: 150, status: 'open' };
const names = new Map([
  ['p1', 'Alex'],
  ['p2', 'Sam'],
]);

describe('questIcon', () => {
  it('distingue les quêtes du conseil', () => {
    expect(questIcon({ ...base, adviceKind: 'emergency' })).toBe('🛡️');
    expect(questIcon({ ...base, adviceKind: 'pea' })).toBe('📈');
    expect(questIcon({ ...base, source: 'boss' })).toBe('🐉');
  });
});

describe('progressText et progressRatio', () => {
  it('écrit et mesure un montant à atteindre', () => {
    const progress = { value: 200, target: 300, kind: 'euro' as const };
    expect(progressText(progress)).toBe(`${formatEuro(200)} sur ${formatEuro(300)}`);
    expect(progressRatio(progress)).toBeCloseTo(2 / 3);
    expect(progressRatio({ value: -50, target: 300, kind: 'euro' })).toBe(0);
    expect(progressRatio({ value: 500, target: 300, kind: 'euro' })).toBe(1);
  });

  it('écrit et mesure un plafond à ne pas dépasser', () => {
    const progress = { value: 4000, target: 2000, kind: 'ceiling' as const };
    expect(progressText(progress)).toBe(`${formatEuro(4000)} sur le compte, à ramener sous ${formatEuro(2000)}`);
    expect(progressRatio(progress)).toBe(0.5);
    expect(progressRatio({ value: 1500, target: 2000, kind: 'ceiling' })).toBe(1);
  });

  it('écrit un compte de mois', () => {
    expect(progressText({ value: 3, target: 5, kind: 'count' })).toBe('3 sur 5');
  });
});

describe('xpText', () => {
  it('dit qui gagne l’XP', () => {
    expect(xpText(base, names, 2)).toBe('+150 XP chacun');
    expect(xpText({ ...base, personIds: ['p2'] }, names, 2)).toBe('+150 XP pour Sam');
    expect(xpText({ ...base, personIds: ['p1'] }, names, 1)).toBe('+150 XP pour Alex');
  });
});

describe('quarterRange', () => {
  it('écrit les trois mois du trimestre', () => {
    expect(quarterRange('2026-01')).toBe('janvier à mars 2026');
    expect(quarterRange('2026-10')).toBe('octobre à décembre 2026');
  });
});
