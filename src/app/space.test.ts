import { describe, expect, it } from 'vitest';
import type { HouseholdSettings } from '../domain/types';
import { linkViewer, personOfViewer, spaceOf } from './space';

const settings: HouseholdSettings = {
  people: [
    { id: 'p1', name: 'Alex' },
    { id: 'p2', name: 'Sam', userId: 'u_sam' },
  ],
  profile: { risk: 'balanced', emergencyMonths: 4, notes: '' },
};

describe('espace de chacun', () => {
  it('reconnaît la personne reliée au compte claude.ai', () => {
    expect(personOfViewer(settings.people, 'u_sam')?.id).toBe('p2');
    expect(personOfViewer(settings.people, 'u_autre')).toBeNull();
    expect(personOfViewer(settings.people, null)).toBeNull();
  });

  it('ouvre l’espace reconnu, sinon le dernier choisi, sinon la première personne', () => {
    expect(spaceOf(settings.people, 'u_sam', 'p1')).toBe('p2');
    expect(spaceOf(settings.people, null, 'p2')).toBe('p2');
    expect(spaceOf(settings.people, null, 'p9')).toBe('p1');
    expect(spaceOf([], null, null)).toBeNull();
  });

  it('relie un compte à une seule personne', () => {
    const linked = linkViewer(settings, 'p1', 'u_sam');
    expect(linked.people).toEqual([
      { id: 'p1', name: 'Alex', userId: 'u_sam' },
      { id: 'p2', name: 'Sam' },
    ]);
  });
});
