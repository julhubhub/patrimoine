import { describe, expect, it } from 'vitest';
import type { Profile } from '../../domain/types';
import { profileChanged, profileCompletion, profileFromForm, profileToForm } from './profileDraft';

const full: Profile = {
  risk: 'aggressive',
  emergencyMonths: 3,
  notes: 'Achat dans 5 ans.',
  horizonYears: 20,
  drawdown: 'buy',
  crypto: 'small',
};

describe('profil d’investisseur', () => {
  it('fait l’aller-retour entre le profil et le formulaire', () => {
    expect(profileFromForm(profileToForm(full))).toEqual(full);
    expect(profileFromForm(profileToForm({ risk: 'balanced', emergencyMonths: 4, notes: '' }))).toEqual({
      risk: 'balanced',
      emergencyMonths: 4,
      notes: '',
    });
  });

  it('retire un choix non renseigné ou inconnu, et nettoie les notes', () => {
    const form = { ...profileToForm(full), horizonYears: '', drawdown: 'paniquer', notes: '  Mariage  ' };
    expect(profileFromForm(form)).toEqual({ risk: 'aggressive', emergencyMonths: 3, notes: 'Mariage', crypto: 'small' });
  });

  it('repère un changement réel, pas des espaces en plus', () => {
    expect(profileChanged(profileToForm(full), full)).toBe(false);
    expect(profileChanged({ ...profileToForm(full), notes: ' Achat dans 5 ans. ' }, full)).toBe(false);
    expect(profileChanged({ ...profileToForm(full), crypto: 'none' }, full)).toBe(true);
  });

  it('compte les questions renseignées', () => {
    expect(profileCompletion(full)).toEqual({ done: 5, total: 5 });
    expect(profileCompletion({ risk: 'balanced', emergencyMonths: 4, notes: '' })).toEqual({ done: 1, total: 5 });
  });
});
