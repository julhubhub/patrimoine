import { describe, expect, it } from 'vitest';
import {
  buyState,
  coinsOf,
  emptyWardrobe,
  giftsAt,
  nextGift,
  SHOP_ITEMS,
  SHOP_SLOTS,
  shopItem,
  visibleItems,
  withPurchase,
  withWorn,
} from './shop';

const item = (id: string) => {
  const found = shopItem(id);
  if (found === undefined) {
    throw new Error(id);
  }
  return found;
};

describe('le catalogue', () => {
  it('a des identifiants uniques et des objets dans chaque rayon', () => {
    expect(new Set(SHOP_ITEMS.map((entry) => entry.id)).size).toBe(SHOP_ITEMS.length);
    for (const slot of SHOP_SLOTS) {
      expect(SHOP_ITEMS.filter((entry) => entry.slot === slot).length).toBeGreaterThanOrEqual(5);
    }
  });

  it('offre un objet gratuit (et seulement gratuit) à chaque niveau de 2 à 10', () => {
    for (let level = 2; level <= 10; level += 1) {
      expect(giftsAt(level)).toHaveLength(1);
    }
    expect(SHOP_ITEMS.filter((entry) => entry.gift !== undefined).every((entry) => entry.price === 0)).toBe(true);
    expect(SHOP_ITEMS.filter((entry) => entry.gift === undefined).every((entry) => entry.price > 0)).toBe(true);
  });

  it('annonce le prochain cadeau', () => {
    expect(nextGift(1)?.id).toBe('bg-sunset');
    expect(nextGift(4)?.gift).toBe(5);
    expect(nextGift(10)).toBeNull();
  });
});

describe('les pièces', () => {
  it('donne une pièce pour 10 XP et retire les achats', () => {
    expect(coinsOf(375, emptyWardrobe('p1'))).toEqual({ earned: 37, spent: 0, balance: 37 });
    const wardrobe = { personId: 'p1', owned: ['hat-cap', 'pet-fox'], worn: {} };
    expect(coinsOf(1200, wardrobe)).toEqual({ earned: 120, spent: 115, balance: 5 });
  });

  it('peut passer sous 0 après un nouveau départ, sans rien retirer', () => {
    const wardrobe = { personId: 'p1', owned: ['pet-fox'], worn: {} };
    expect(coinsOf(100, wardrobe).balance).toBe(-70);
  });
});

describe('acheter et porter', () => {
  it('dit ce qu’on peut faire de chaque objet', () => {
    const wardrobe = { personId: 'p1', owned: ['hat-cap'], worn: {} };
    expect(buyState(item('hat-cap'), wardrobe, 1, 0)).toBe('owned');
    expect(buyState(item('bg-sunset'), wardrobe, 2, 0)).toBe('owned');
    expect(buyState(item('bg-sunset'), wardrobe, 1, 0)).toBe('gift');
    expect(buyState(item('frame-gold'), wardrobe, 4, 99_999)).toBe('level');
    expect(buyState(item('pet-fox'), wardrobe, 3, 1000)).toBe('coins');
    expect(buyState(item('pet-fox'), wardrobe, 3, 1150)).toBe('ok');
  });

  it('achète un objet et le porte aussitôt, sans toucher à l’original', () => {
    const before = emptyWardrobe('p1');
    const after = withPurchase(before, 'hat-cap', 1, 400);
    expect(after).toEqual({ personId: 'p1', owned: ['hat-cap'], worn: { hat: 'hat-cap' } });
    expect(before.owned).toEqual([]);
  });

  it('refuse un achat impossible', () => {
    expect(() => withPurchase(emptyWardrobe('p1'), 'hat-cap', 1, 100)).toThrow();
    expect(() => withPurchase(emptyWardrobe('p1'), 'bg-sunset', 5, 9999)).toThrow();
    expect(() => withPurchase(emptyWardrobe('p1'), 'inconnu', 5, 9999)).toThrow();
  });

  it('porte et retire un objet qu’on a, et refuse les autres', () => {
    const wardrobe = { personId: 'p1', owned: ['hat-cap'], worn: {} };
    expect(withWorn(wardrobe, 'hat', 'hat-cap', 1).worn).toEqual({ hat: 'hat-cap' });
    expect(withWorn(wardrobe, 'background', 'bg-sunset', 2).worn).toEqual({ background: 'bg-sunset' });
    expect(withWorn({ ...wardrobe, worn: { hat: 'hat-cap' } }, 'hat', null, 1).worn).toEqual({});
    expect(() => withWorn(wardrobe, 'hat', 'hat-pirate', 9)).toThrow();
    expect(() => withWorn(wardrobe, 'frame', 'hat-cap', 1)).toThrow();
  });

  it('n’affiche que ce que la personne a encore', () => {
    const wardrobe = { personId: 'p1', owned: ['hat-cap'], worn: { hat: 'hat-cap', background: 'bg-sunset' } };
    expect(visibleItems(wardrobe, 2)).toEqual({ hat: 'hat-cap', background: 'bg-sunset' });
    // Revenu au niveau 1 : le fond offert au niveau 2 n'est plus à elle, il ne s'affiche plus.
    expect(visibleItems(wardrobe, 1)).toEqual({ hat: 'hat-cap' });
    expect(visibleItems(undefined, 5)).toEqual({});
  });
});
