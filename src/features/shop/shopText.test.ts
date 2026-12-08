import { describe, expect, it } from 'vitest';
import { emptyWardrobe, shopItem } from '../../domain/shop';
import { giftLabel, itemBadge, itemHint, wornTitle } from './shopText';

const item = (id: string) => {
  const found = shopItem(id);
  if (found === undefined) {
    throw new Error(id);
  }
  return found;
};

describe('textes de la boutique', () => {
  it('écrit l’état de chaque vignette', () => {
    expect(itemBadge(item('hat-cap'), 'owned', true)).toBe('✓ porté');
    expect(itemBadge(item('hat-cap'), 'owned', false)).toBe('à vous');
    expect(itemBadge(item('bg-sunset'), 'gift', false)).toBe('🎁 niv. 2');
    expect(itemBadge(item('frame-gold'), 'level', false)).toBe('🔒 niv. 5');
    expect(itemBadge(item('pet-fox'), 'coins', false)).toBe('🪙 80');
  });

  it('explique pourquoi on ne peut pas encore l’acheter', () => {
    expect(itemHint(item('bg-sunset'), 'gift', 0, emptyWardrobe('p1'))).toBe('Offert en atteignant le niveau 2.');
    expect(itemHint(item('frame-gold'), 'level', 0, emptyWardrobe('p1'))).toBe('Se débloque au niveau 5.');
    expect(itemHint(item('pet-fox'), 'coins', 650, emptyWardrobe('p1'))).toBe('Il vous manque 15 pièces (environ 150 XP).');
    expect(itemHint(item('pet-fox'), 'ok', 900, emptyWardrobe('p1'))).toBeNull();
  });

  it('écrit le titre porté et le cadeau', () => {
    expect(wornTitle('title-rock')).toBe('« Roc des marchés »');
    expect(wornTitle('hat-cap')).toBeNull();
    expect(wornTitle(undefined)).toBeNull();
    expect(giftLabel(item('bg-sunset'))).toBe('Coucher de soleil offert');
  });
});
