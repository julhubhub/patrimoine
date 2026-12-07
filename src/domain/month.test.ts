import { describe, expect, it } from 'vitest';
import {
  addMonths,
  formatDuration,
  formatMonthLong,
  sinceText,
  formatMonthName,
  formatMonthShort,
  isMonthKey,
  monthOf,
  monthRange,
  monthsBetween,
} from './month';

describe('isMonthKey', () => {
  it('accepte un mois au format AAAA-MM', () => {
    expect(isMonthKey('2025-01')).toBe(true);
    expect(isMonthKey('2026-12')).toBe(true);
  });

  it('refuse les autres formats', () => {
    for (const value of ['2025-1', '2025-13', '2025-00', '25-01', '2025/01', '2025-01-15', '']) {
      expect(isMonthKey(value)).toBe(false);
    }
  });
});

describe('addMonths', () => {
  it('passe d’une année à l’autre dans les deux sens', () => {
    expect(addMonths('2025-11', 3)).toBe('2026-02');
    expect(addMonths('2025-01', -1)).toBe('2024-12');
    expect(addMonths('2026-03', -12)).toBe('2025-03');
    expect(addMonths('2026-03', 0)).toBe('2026-03');
  });

  it('refuse un mois invalide ou un nombre de mois non entier', () => {
    expect(() => addMonths('2025-13', 1)).toThrow(RangeError);
    expect(() => addMonths('2025-01', 1.5)).toThrow(RangeError);
  });
});

describe('monthsBetween', () => {
  it('compte les mois entre deux mois, d’une année à l’autre', () => {
    expect(monthsBetween('2026-11', '2027-06')).toBe(7);
    expect(monthsBetween('2026-11', '2026-11')).toBe(0);
    expect(monthsBetween('2027-06', '2026-11')).toBe(-7);
  });
});

describe('formatDuration', () => {
  it('écrit une durée en mois et en années', () => {
    expect(formatDuration(0)).toBe('0 mois');
    expect(formatDuration(7)).toBe('7 mois');
    expect(formatDuration(12)).toBe('1 an');
    expect(formatDuration(13)).toBe('1 an et 1 mois');
    expect(formatDuration(49)).toBe('4 ans et 1 mois');
    expect(formatDuration(96)).toBe('8 ans');
  });

  it('refuse une durée négative ou non entière', () => {
    expect(() => formatDuration(-1)).toThrow(RangeError);
    expect(() => formatDuration(1.5)).toThrow(RangeError);
  });
});

describe('monthRange', () => {
  it('liste tous les mois, bornes comprises', () => {
    expect(monthRange('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(monthRange('2026-05', '2026-05')).toEqual(['2026-05']);
  });

  it('renvoie une liste vide si la fin est avant le début', () => {
    expect(monthRange('2026-05', '2026-04')).toEqual([]);
  });
});

describe('formatMonthLong et formatMonthShort', () => {
  it('écrivent le mois en français', () => {
    expect(formatMonthLong('2025-01')).toBe('janvier 2025');
    expect(formatMonthLong('2026-08')).toBe('août 2026');
    expect(formatMonthShort('2025-01')).toBe('janv. 25');
  });

  it('formatMonthName donne le mois seul', () => {
    expect(formatMonthName('2026-08')).toBe('août');
    expect(formatMonthName('2027-12')).toBe('décembre');
  });
});

describe('monthOf', () => {
  it('donne le mois d’une date, à l’heure locale', () => {
    expect(monthOf(new Date(2026, 11, 6))).toBe('2026-12');
    expect(monthOf(new Date(2027, 0, 31, 23, 59))).toBe('2027-01');
  });
});

describe('sinceText', () => {
  it('parle d’un mois quand le bilan précédent est le mois d’avant', () => {
    expect(sinceText('2026-10', '2026-11')).toBe('en un mois');
    expect(sinceText('2025-12', '2026-01')).toBe('en un mois');
  });

  it('donne la vraie période quand un mois n’a pas de bilan', () => {
    expect(sinceText('2026-09', '2026-11')).toBe('depuis fin septembre 2026');
  });
});
