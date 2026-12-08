// Profil d'investisseur : lecture du formulaire des Réglages.
import {
  CRYPTO_STANCES,
  DRAWDOWN_REACTIONS,
  HORIZON_CHOICES,
  type Profile,
  type RiskProfile,
} from '../../domain/types';

/** Le formulaire tel que saisi : les choix facultatifs valent '' tant qu'ils ne sont pas renseignés. */
export interface ProfileForm {
  risk: RiskProfile;
  emergencyMonths: string;
  notes: string;
  horizonYears: string;
  drawdown: string;
  crypto: string;
}

export function profileToForm(profile: Profile): ProfileForm {
  return {
    risk: profile.risk,
    emergencyMonths: String(profile.emergencyMonths),
    notes: profile.notes,
    horizonYears: profile.horizonYears === undefined ? '' : String(profile.horizonYears),
    drawdown: profile.drawdown ?? '',
    crypto: profile.crypto ?? '',
  };
}

/** Le profil à enregistrer : un choix facultatif non renseigné (ou inconnu) est retiré. */
export function profileFromForm(form: ProfileForm): Profile {
  const horizon = HORIZON_CHOICES.find((years) => String(years) === form.horizonYears);
  const drawdown = DRAWDOWN_REACTIONS.find((value) => value === form.drawdown);
  const crypto = CRYPTO_STANCES.find((value) => value === form.crypto);
  return {
    risk: form.risk,
    emergencyMonths: Number(form.emergencyMonths),
    notes: form.notes.trim(),
    ...(horizon === undefined ? {} : { horizonYears: horizon }),
    ...(drawdown === undefined ? {} : { drawdown }),
    ...(crypto === undefined ? {} : { crypto }),
  };
}

/** Vrai si le formulaire change quelque chose au profil enregistré. */
export function profileChanged(form: ProfileForm, profile: Profile): boolean {
  return JSON.stringify(profileFromForm(form)) !== JSON.stringify(profileFromForm(profileToForm(profile)));
}

/** Nombre de questions du profil d'investisseur renseignées, sur le total (attitude face au risque toujours comptée). */
export function profileCompletion(profile: Profile): { done: number; total: number } {
  const optional = [profile.horizonYears, profile.drawdown, profile.crypto, profile.notes === '' ? undefined : profile.notes];
  return { done: 1 + optional.filter((value) => value !== undefined).length, total: 1 + optional.length };
}
