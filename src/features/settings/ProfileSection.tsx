// Réglages : le profil d'investisseur, transmis aux conseils calculés et à l'avis de Claude.
import { useId, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { Field, SaveStatus, useSaveAction } from '../../components/forms';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TEXT_LIMITS } from '../../data/codec';
import {
  CRYPTO_STANCE_LABELS,
  CRYPTO_STANCES,
  DRAWDOWN_LABELS,
  DRAWDOWN_REACTIONS,
  HORIZON_CHOICES,
  RISK_LABELS,
  RISK_PROFILES,
  type HouseholdSettings,
  type RiskProfile,
} from '../../domain/types';
import { profileChanged, profileCompletion, profileFromForm, profileToForm, type ProfileForm } from './profileDraft';

const RISK_OPTIONS = RISK_PROFILES.map((value) => ({ value, label: RISK_LABELS[value] }));
const RISK_HINTS: Record<RiskProfile, string> = {
  prudent: 'Vous préférez éviter les baisses, même si cela rapporte moins.',
  balanced: 'Vous acceptez des baisses passagères pour une partie de l’épargne de long terme.',
  dynamic: 'Vous visez le long terme et supportez bien les baisses de marché.',
  aggressive: 'Vous visez la croissance sur 10 ans et plus, et acceptez de fortes baisses en chemin.',
};

const NOT_SET = 'Non renseigné';

export function ProfileSection({ settings }: { settings: HouseholdSettings }) {
  const { actions, canWrite } = useApp();
  const titleId = useId();
  const [form, setForm] = useState<ProfileForm>(() => profileToForm(settings.profile));
  const save = useSaveAction();
  const changed = profileChanged(form, settings.profile);
  const completion = profileCompletion(settings.profile);
  const profile = settings.profile;

  function set<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    await save.run(() => actions.saveSettings({ ...settings, profile: profileFromForm(form) }));
  }

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Profil d’investisseur
        </h2>
        <p className="card-sub">
          {completion.done}/{completion.total} renseignés
        </p>
      </div>
      <p className="muted profile-intro">
        Ce que les conseils et Claude savent de vous. Plus il est précis, plus l’avis de Claude est tranché.
      </p>
      {canWrite ? (
        <form className="form" onSubmit={submit} noValidate>
          <div className="field profile-risk">
            <p className="field-label" aria-hidden="true">
              Face au risque, vous êtes plutôt…
            </p>
            <SegmentedControl
              legend="Face au risque, vous êtes plutôt…"
              options={RISK_OPTIONS}
              value={form.risk}
              onChange={(value) => set('risk', value)}
            />
            <p className="field-hint">{RISK_HINTS[form.risk]}</p>
          </div>
          <Field
            label="Horizon de placement"
            optional
            hint="Dans combien de temps aurez-vous besoin de la plus grosse partie de l’argent investi ?"
          >
            {(control) => (
              <select
                {...control}
                className="input input-narrow"
                value={form.horizonYears}
                onChange={(event) => set('horizonYears', event.target.value)}
              >
                <option value="">{NOT_SET}</option>
                {HORIZON_CHOICES.map((years) => (
                  <option key={years} value={String(years)}>
                    {years} ans{years === HORIZON_CHOICES.at(-1) ? ' ou plus' : ''}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            label="Si la bourse perdait 30 % en six mois, vous…"
            optional
            hint="Cela arrive quelques fois par décennie. Votre réponse honnête compte plus qu’une réponse idéale."
          >
            {(control) => (
              <select
                {...control}
                className="input"
                value={form.drawdown}
                onChange={(event) => set('drawdown', event.target.value)}
              >
                <option value="">{NOT_SET}</option>
                {DRAWDOWN_REACTIONS.map((value) => (
                  <option key={value} value={value}>
                    {DRAWDOWN_LABELS[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Les cryptomonnaies, pour vous" optional>
            {(control) => (
              <select
                {...control}
                className="input"
                value={form.crypto}
                onChange={(event) => set('crypto', event.target.value)}
              >
                <option value="">{NOT_SET}</option>
                {CRYPTO_STANCES.map((value) => (
                  <option key={value} value={value}>
                    {CRYPTO_STANCE_LABELS[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            label="Épargne de précaution visée"
            hint="En mois de dépenses : de quoi faire face à un imprévu (3 à 6 mois est l’usage)."
          >
            {(control) => (
              <select
                {...control}
                className="input input-narrow"
                value={form.emergencyMonths}
                onChange={(event) => set('emergencyMonths', event.target.value)}
              >
                {[2, 3, 4, 5, 6, 8, 10, 12].map((value) => (
                  <option key={value} value={String(value)}>
                    {value} mois
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            label="Situation et projets"
            optional
            hint="Quelques mots transmis à l’avis de Claude : projets et dates, mariage ou PACS, achat, enfants, ce qui compte pour vous…"
          >
            {(control) => (
              <textarea
                {...control}
                className="input"
                rows={3}
                value={form.notes}
                maxLength={TEXT_LIMITS.notes}
                onChange={(event) => set('notes', event.target.value)}
              />
            )}
          </Field>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={!changed || save.state.kind === 'saving'}>
              Enregistrer le profil
            </button>
            <SaveStatus state={save.state} />
          </div>
        </form>
      ) : (
        <dl className="facts">
          <div>
            <dt>Face au risque</dt>
            <dd>{RISK_LABELS[profile.risk]}</dd>
          </div>
          <div>
            <dt>Horizon de placement</dt>
            <dd>{profile.horizonYears === undefined ? NOT_SET : `${profile.horizonYears} ans`}</dd>
          </div>
          <div>
            <dt>Si la bourse perdait 30 % en six mois</dt>
            <dd>{profile.drawdown === undefined ? NOT_SET : DRAWDOWN_LABELS[profile.drawdown]}</dd>
          </div>
          <div>
            <dt>Cryptomonnaies</dt>
            <dd>{profile.crypto === undefined ? NOT_SET : CRYPTO_STANCE_LABELS[profile.crypto]}</dd>
          </div>
          <div>
            <dt>Épargne de précaution visée</dt>
            <dd>{profile.emergencyMonths} mois de dépenses</dd>
          </div>
          <div>
            <dt>Situation et projets</dt>
            <dd>{profile.notes === '' ? 'Non renseignés' : profile.notes}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
