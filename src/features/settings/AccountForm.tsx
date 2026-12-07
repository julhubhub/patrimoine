import { useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { Field, MonthSelect, SaveStatus, useSaveAction } from '../../components/forms';
import { TEXT_LIMITS } from '../../data/codec';
import { newId } from '../../data/ids';
import { monthOf } from '../../domain/month';
import {
  ACCOUNT_TYPE_NAMES,
  ACCOUNT_TYPES,
  DEFAULT_LIQUIDITY,
  isInvestedType,
  LIQUIDITY_HINTS,
  LIQUIDITY_LABELS,
  LIQUIDITY_LEVELS,
  type Account,
  type Liquidity,
} from '../../domain/types';
import { accountFromDraft, draftFromAccount, EMPLOYER_STOCK_TYPES, type AccountErrors } from './accountDraft';

interface AccountFormProps {
  /** Compte modifié, ou null pour en créer un. */
  account: Account | null;
  onDone: () => void;
}

/** Création ou modification d'un compte. */
export function AccountForm({ account, onDone }: AccountFormProps) {
  const { data, actions, today } = useApp();
  const people = data.settings?.people ?? [];
  const [draft, setDraft] = useState(() =>
    draftFromAccount(account, { ownerId: people[0]?.id ?? '', month: monthOf(today) }),
  );
  const [errors, setErrors] = useState<AccountErrors>({});
  const save = useSaveAction();
  const thisYear = today.getFullYear();

  function update<K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = accountFromDraft(draft, account?.id ?? newId());
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    if (await save.run(() => actions.saveAccount(result.account))) {
      onDone();
    }
  }

  return (
    <form className="form account-form" onSubmit={submit} noValidate>
      <h3 className="form-title">{account === null ? 'Nouveau compte' : `Modifier « ${account.name} »`}</h3>
      <div className="form-row">
        <Field label="Nom du compte" error={errors.name} hint="Par exemple : Livret A, PEA, Compte courant.">
          {(control) => (
            <input
              {...control}
              className="input"
              value={draft.name}
              maxLength={TEXT_LIMITS.name}
              onChange={(event) => update('name', event.target.value)}
            />
          )}
        </Field>
        <Field label="Établissement" optional error={errors.institution}>
          {(control) => (
            <input
              {...control}
              className="input"
              value={draft.institution}
              maxLength={TEXT_LIMITS.name}
              onChange={(event) => update('institution', event.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="form-row">
        <Field label="Type de compte">
          {(control) => (
            <select
              {...control}
              className="input"
              value={draft.type}
              onChange={(event) => update('type', event.target.value as Account['type'])}
            >
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ACCOUNT_TYPE_NAMES[type]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Titulaire">
          {(control) => (
            <select
              {...control}
              className="input"
              value={draft.ownerId}
              onChange={(event) => update('ownerId', event.target.value)}
            >
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <div className="form-row">
        <Field
          label="Disponibilité"
          hint={LIQUIDITY_HINTS[draft.liquidity === 'auto' ? DEFAULT_LIQUIDITY[draft.type] : draft.liquidity]}
        >
          {(control) => (
            <select
              {...control}
              className="input"
              value={draft.liquidity}
              onChange={(event) => update('liquidity', event.target.value as Liquidity | 'auto')}
            >
              <option value="auto">Selon le type : {LIQUIDITY_LABELS[DEFAULT_LIQUIDITY[draft.type]].toLowerCase()}</option>
              {LIQUIDITY_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {LIQUIDITY_LABELS[level]}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {draft.type !== 'current' && (
        <div className="form-row">
          <Field
            label="Versement mensuel prévu"
            optional
            error={errors.contribution}
            hint={
              isInvestedType(draft.type)
                ? 'Compte dans l’épargne prévue du Budget et pré-remplit « versé ce mois-ci » dans le bilan. En euros.'
                : 'Compte dans l’épargne prévue du Budget et dans les projections. En euros.'
            }
          >
            {(control) => (
              <input
                {...control}
                className="input"
                inputMode="decimal"
                value={draft.contribution}
                onChange={(event) => update('contribution', event.target.value)}
              />
            )}
          </Field>
          <Field
            label="Argent bloqué jusqu’au"
            optional
            error={errors.lockedUntil}
            hint={
              draft.type === 'retirement'
                ? 'Vide : bloqué jusqu’à la retraite.'
                : 'Avant cette date, le compte compte comme bloqué. Vide : sa disponibilité ci-dessus.'
            }
          >
            {(control) => (
              <input
                {...control}
                className="input"
                type="date"
                value={draft.lockedUntil}
                onChange={(event) => update('lockedUntil', event.target.value)}
              />
            )}
          </Field>
        </div>
      )}
      {EMPLOYER_STOCK_TYPES.includes(draft.type) && (
        <label className="check">
          <input
            type="checkbox"
            checked={draft.employerStock}
            onChange={(event) => update('employerStock', event.target.checked)}
          />
          <span>Contient surtout des actions de mon employeur (Shareplan, plan d’actionnariat…)</span>
        </label>
      )}
      {account !== null && (
        <div className="closing">
          <label className="check">
            <input type="checkbox" checked={draft.closed} onChange={(event) => update('closed', event.target.checked)} />
            <span>Ce compte est clôturé</span>
          </label>
          {draft.closed && (
            <MonthSelect
              legend="Ne compte plus à partir de"
              value={draft.closedFrom}
              onChange={(month) => update('closedFrom', month)}
              fromYear={thisYear - 10}
              toYear={thisYear + 1}
              hint="Son historique est gardé ; il disparaît du bilan et des totaux à partir de ce mois."
            />
          )}
        </div>
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={save.state.kind === 'saving'}>
          Enregistrer
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Annuler
        </button>
        <SaveStatus state={save.state} />
      </div>
    </form>
  );
}
