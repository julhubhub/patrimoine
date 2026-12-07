// Ajout ou modification d'un objectif, avec l'aperçu de sa projection en direct pendant la saisie.
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { Field, MonthSelect, SaveStatus, useSaveAction } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { TEXT_LIMITS } from '../../data/codec';
import { newId } from '../../data/ids';
import { formatEuro } from '../../domain/money';
import { addMonths, monthOf } from '../../domain/month';
import { accountRowsAt, isClosedAt } from '../../domain/networth';
import { projectGoal, projectionStart } from '../../domain/projection';
import { joinNames, quote } from '../../domain/text';
import type { Account, Goal } from '../../domain/types';
import { GoalChart } from './GoalChart';
import { draftFromGoal, goalFromDraft, previewGoal, type GoalDraft, type GoalErrors } from './goalDraft';
import { GoalStatusBadge } from './GoalStatusBadge';
import { catchUpText, projectionText } from './goalText';

// Noms proposés pendant la saisie (le champ reste libre).
const SUGGESTIONS = [
  'Épargne de précaution',
  'Apport pour un achat immobilier',
  'Mariage',
  'Voyage',
  'Voiture',
  'Travaux',
  'Naissance',
  'Retraite',
];

/** Jusqu'à 50 ans à l'avance dans la liste des années. */
const MAX_YEARS_AHEAD = 50;

interface GoalFormProps {
  /** Objectif modifié, ou null pour en ajouter un. */
  goal: Goal | null;
  /** Fermeture du formulaire, avec l'objectif enregistré (ou modifié) ; null après une suppression ou un ajout annulé. */
  onDone: (goalId: string | null) => void;
}

export function GoalForm({ goal, onDone }: GoalFormProps) {
  const { data, household, actions, today } = useApp();
  const now = monthOf(today);
  const [draft, setDraft] = useState(() => draftFromGoal(goal, addMonths(now, 12)));
  const [errors, setErrors] = useState<GoalErrors>({});
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const save = useSaveAction();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const monthlyRef = useRef<HTMLInputElement>(null);
  const suggestionsId = useId();
  const accountsHintId = useId();
  const previewTitleId = useId();
  const saving = save.state.kind === 'saving';
  const people = data.settings?.people ?? [];

  // À l'ouverture, le clavier et le lecteur d'écran arrivent sur le formulaire.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // « Garder l'objectif » : le clavier revient sur « Supprimer » au lieu de se perdre en haut de la page.
  const deleteRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  useEffect(() => {
    if (wasConfirming.current && !confirmingDelete) {
      deleteRef.current?.focus();
    }
    wasConfirming.current = confirmingDelete;
  }, [confirmingDelete]);

  // Comptes proposés : ouverts ce mois-ci, sauf les comptes courants (leur solde sert aux dépenses du mois).
  const offered = data.accounts.filter((account) => account.type !== 'current' && !isClosedAt(account, now));
  const balances = useMemo(() => {
    const rows = accountRowsAt(household, projectionStart(household, today));
    return new Map(rows.map((row) => [row.account.id, row.balance]));
  }, [household, today]);
  // Les autres objectifs qui comptent déjà un compte : son solde serait compté deux fois.
  const usedBy = useMemo(() => {
    const names = new Map<string, string[]>();
    for (const other of data.goals) {
      if (other.id === goal?.id) {
        continue;
      }
      for (const accountId of other.accountIds) {
        names.set(accountId, [...(names.get(accountId) ?? []), other.name]);
      }
    }
    return names;
  }, [data.goals, goal]);
  const preview = useMemo(() => {
    const candidate = previewGoal(draft);
    return candidate === null ? null : projectGoal(candidate, household, today);
  }, [draft, household, today]);

  // Comptes regroupés par personne, dans l'ordre des Réglages.
  const known = new Set(people.map((person) => person.id));
  const groups = [
    ...people.map((person) => ({
      key: person.id,
      title: person.name,
      accounts: offered.filter((account) => account.ownerId === person.id),
    })),
    { key: 'autres', title: 'Autres', accounts: offered.filter((account) => !known.has(account.ownerId)) },
  ].filter((group) => group.accounts.length > 0);

  function update<K extends keyof GoalDraft>(key: K, value: GoalDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function toggleAccount(accountId: string, checked: boolean) {
    setDraft((current) => ({
      ...current,
      accountIds: checked
        ? [...current.accountIds, accountId]
        : current.accountIds.filter((item) => item !== accountId),
    }));
  }

  // Le bouton disparaît une fois le versement repris : le clavier passe au champ du versement.
  function applyRequired(amount: number) {
    update('monthly', String(amount));
    monthlyRef.current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = goalFromDraft(draft, goal?.id ?? newId(), {
      now,
      accountIds: offered.map((account) => account.id),
    });
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    if (await save.run(() => actions.saveGoal(result.goal))) {
      onDone(result.goal.id);
    }
  }

  async function remove() {
    if (goal !== null && (await save.run(() => actions.deleteGoal(goal.id)))) {
      onDone(null);
    }
  }

  const catchUp = preview === null ? null : catchUpText(preview);
  const required = preview?.status === 'late' ? preview.requiredMonthly : null;

  return (
    <form className="form" onSubmit={submit} noValidate>
      <h2 ref={titleRef} tabIndex={-1} className="form-title">
        {goal === null ? 'Nouvel objectif' : `Modifier ${quote(goal.name)}`}
      </h2>
      <div className="form-row">
        <Field label="Nom" error={errors.name} hint="Par exemple : Épargne de précaution, Apport, Mariage, Voyage.">
          {(control) => (
            <>
              <input
                {...control}
                className="input"
                list={suggestionsId}
                autoComplete="off"
                value={draft.name}
                maxLength={TEXT_LIMITS.name}
                onChange={(event) => update('name', event.target.value)}
              />
              <datalist id={suggestionsId}>
                {SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Montant visé" error={errors.target} hint="En euros.">
          {(control) => (
            <input
              {...control}
              className="input input-narrow"
              inputMode="decimal"
              value={draft.target}
              onChange={(event) => update('target', event.target.value)}
            />
          )}
        </Field>
      </div>
      <MonthSelect
        legend="Pour quand ?"
        value={draft.targetMonth}
        onChange={(month) => update('targetMonth', month)}
        fromYear={today.getFullYear()}
        toYear={today.getFullYear() + MAX_YEARS_AHEAD}
        hint="Le montant doit être réuni à la fin de ce mois."
        error={errors.targetMonth}
      />
      <fieldset className="field goal-accounts" aria-describedby={accountsHintId}>
        <legend className="field-label">
          Comptes qui servent à cet objectif <span className="field-optional">(facultatif)</span>
        </legend>
        <p id={accountsHintId} className="field-hint">
          Leur solde au dernier bilan compte pour l’objectif. Les comptes courants ne sont pas proposés : leur solde sert
          aux dépenses du mois.
        </p>
        {groups.length === 0 ? (
          <p className="muted">
            Aucun livret ni placement pour l’instant : ajoutez-les dans les Réglages, ou indiquez plus bas l’argent déjà
            mis de côté.
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.key} className="goal-account-group">
              {(people.length > 1 || group.key === 'autres') && <p className="group-title">{group.title}</p>}
              <ul className="goal-account-list">
                {group.accounts.map((account) => (
                  <AccountChoice
                    key={account.id}
                    account={account}
                    balance={balances.get(account.id)}
                    checked={draft.accountIds.includes(account.id)}
                    otherGoals={usedBy.get(account.id) ?? []}
                    onChange={(checked) => toggleAccount(account.id, checked)}
                  />
                ))}
              </ul>
            </div>
          ))
        )}
      </fieldset>
      <div className="form-row">
        <Field
          label="Déjà mis de côté ailleurs"
          optional
          error={errors.startAmount}
          hint="Argent réservé à cet objectif hors des comptes cochés, en euros."
        >
          {(control) => (
            <input
              {...control}
              className="input input-narrow"
              inputMode="decimal"
              value={draft.startAmount}
              onChange={(event) => update('startAmount', event.target.value)}
            />
          )}
        </Field>
        <Field label="Versement chaque mois" error={errors.monthly} hint="Ce que vous comptez y mettre, en euros.">
          {(control) => (
            <input
              {...control}
              ref={monthlyRef}
              className="input input-narrow"
              inputMode="decimal"
              value={draft.monthly}
              onChange={(event) => update('monthly', event.target.value)}
            />
          )}
        </Field>
        <Field
          label="Rendement supposé (% par an)"
          error={errors.rate}
          hint="Une hypothèse, jamais une garantie. 0 pour ne compter que vos versements."
        >
          {(control) => (
            <input
              {...control}
              className="input input-narrow"
              inputMode="decimal"
              value={draft.rate}
              onChange={(event) => update('rate', event.target.value)}
            />
          )}
        </Field>
      </div>
      <section className="goal-preview" aria-labelledby={previewTitleId}>
        <div className="goal-head">
          <h3 id={previewTitleId} className="goal-preview-title">
            Aperçu en direct
          </h3>
          {preview !== null && <GoalStatusBadge status={preview.status} />}
        </div>
        {preview === null ? (
          <p className="muted">Indiquez le montant visé pour voir la projection.</p>
        ) : (
          <>
            <p>{projectionText(preview)}</p>
            {catchUp !== null && <p className="muted">{catchUp}</p>}
            {required !== null && (
              <div>
                <button type="button" className="btn btn-secondary btn-small" onClick={() => applyRequired(required)}>
                  Verser {formatEuro(required)} par mois
                </button>
              </div>
            )}
            <GoalChart projection={preview} />
          </>
        )}
      </section>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          Enregistrer
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onDone(goal?.id ?? null)}>
          Annuler
        </button>
        {goal !== null &&
          (confirmingDelete ? (
            <>
              <button type="button" className="btn btn-danger" onClick={remove} disabled={saving} autoFocus>
                Confirmer la suppression
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmingDelete(false)}>
                Garder l’objectif
              </button>
            </>
          ) : (
            <button ref={deleteRef} type="button" className="btn btn-ghost" onClick={() => setConfirmingDelete(true)}>
              <Icon name="trash" size={18} />
              Supprimer
            </button>
          ))}
        <SaveStatus state={save.state} />
      </div>
    </form>
  );
}

interface AccountChoiceProps {
  account: Account;
  /** Solde au dernier bilan ; absent si le compte n'en a pas encore. */
  balance: number | undefined;
  checked: boolean;
  /** Noms des autres objectifs qui comptent déjà ce compte. */
  otherGoals: readonly string[];
  onChange: (checked: boolean) => void;
}

function AccountChoice({ account, balance, checked, otherGoals, onChange }: AccountChoiceProps) {
  return (
    <li>
      <label className="check">
        <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
        <span>
          {account.name}
          <span className="muted"> · {balance === undefined ? 'pas encore de solde' : formatEuro(balance)}</span>
          {otherGoals.length > 0 && (
            <span className="goal-account-shared">
              Déjà compté pour {joinNames(otherGoals.map(quote))} : son solde compterait deux fois.
            </span>
          )}
        </span>
      </label>
    </li>
  );
}
