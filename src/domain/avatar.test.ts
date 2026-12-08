import { describe, expect, it } from 'vitest';
import { decodeLook, defaultLook, nextUnlock, tierOf, wornAccessory } from './avatar';

describe('avatars', () => {
  it('fait évoluer la tenue aux niveaux 3, 5 et 8', () => {
    expect([1, 2, 3, 4, 5, 7, 8, 12].map(tierOf)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('ne fait porter un accessoire qu’une fois débloqué', () => {
    const look = { ...defaultLook('m'), accessory: 'crown' as const };
    expect(wornAccessory(look, 9)).toBe('none');
    expect(wornAccessory(look, 10)).toBe('crown');
    expect(wornAccessory({ ...look, accessory: 'glasses' }, 1)).toBe('glasses');
  });

  it('annonce le prochain déblocage', () => {
    expect(nextUnlock(1)).toEqual({ level: 3, label: 'sweat' });
    expect(nextUnlock(5)).toEqual({ level: 6, label: 'casque' });
    expect(nextUnlock(10)).toBeNull();
  });

  it('relit un avatar enregistré et écarte un avatar abîmé', () => {
    const look = defaultLook('f');
    expect(decodeLook(JSON.parse(JSON.stringify(look)))).toEqual(look);
    expect(decodeLook({ ...look, skin: 9 })).toBeUndefined();
    expect(decodeLook({ ...look, hairStyle: 'iroquoise' })).toBeUndefined();
    expect(decodeLook({ ...look, accessory: 'cape' })).toBeUndefined();
    expect(decodeLook('avatar')).toBeUndefined();
  });
});
