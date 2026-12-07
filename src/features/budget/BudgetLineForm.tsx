// Ajout ou modification d'une ligne du budget : nom, montant, à qui elle revient et, si elle est commune, son partage.
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { Field, SaveStatus, useSaveAction } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { TEXT_LIMITS } from '../../data/codec';
import { newId } from '../../data/ids';
import { incomeShares } from '../../domain/budget';
import { formatAmountInput, formatShare } from '../../domain/money';
import { ofName } from '../../domain/text';
import { SHARED, type BudgetKind, type BudgetLine, type Person, type SplitRule } from '../../domain/types';
import { draftFromLine, lineFromDraft, parseSharePercent, splitRuleName, type BudgetErrors } from './budgetDraft';

const KIND_NAMES: Record<BudgetKind, string> = {
  income: 'Revenu',
  expense: 'Dépense',
  saving: 'Épargne prévue',
};

const NEW_TITLES: Record<BudgetKind, string> = {
  income: 'Nouveau revenu',
  expense: 'Nouvelle dépense',
  saving: 'Nouvelle épargne prévue',
};

const LABEL_HINTS: Record<BudgetKind, string> = {
  income: 'Par exemple : Salaire net, Primes (moyenne par mois).',
  expense: 'Par exemple : Loyer, Courses, Énergie, Internet.',
  saving: 'Par exemple : Livret A, Assurance-vie.',
};

// Noms proposés pendant la saisie (le champ reste libre).
const SUGGESTIONS: Record<BudgetKind, readonly string[]> = {
  income: ['Salaire net', 'Primes (moyenne par mois)', 'Intéressement et participation', 'Allocations'],
  expense: [
    'Loyer',
    'Courses',
    'Énergie',
    'Internet',
    'Téléphone',
    'Assurance habitation',
    'Mutuelle',
    'Abonnements',
    'Voiture',
    'Transports',
    'Loisirs',
    'Vacances',
  ],
  saving: ['Livret A', 'LDDS', 'Assurance-vie', 'PER', 'Épargne salariale'],
};

const SPLIT_RULES: readonly SplitRule[] = ['income', 'equal', 'custom'];

/** À qui revient une nouvelle ligne : commune pour une dépense, sinon à la première personne. */
function defaultOwner(kind: BudgetKind, people: readonly Person[]): string {
  if (kind === 'expense' && people.length > 1) {
    return SHARED;
  }
  return people[0]?.id ?? SHARED;
}

interface BudgetLineFormProps {
  /** Ligne modifiée, ou null pour en ajouter une. */
  line: BudgetLine | null;
  /** Nature d'une nouvelle ligne : celle de la carte où l'on a cliqué « Ajouter ». */
  kind: BudgetKind;
  onDone: () => void;
}

export function BudgetLineForm({ line, kind, onDone }: BudgetLineFormProps) {
  const { data, actions } = useApp();
  const people = useMemo(() => data.settings?.people ?? [], [data.settings]);
  const [draft, setDraft] = useState(() => draftFromLine(line, { kind, owner: defaultOwner(kind, people) }));
  const [errors, setErrors] = useState<BudgetErrors>({});
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const save = useSaveAction();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const suggestionsId = useId();
  const splitName = useId();
  const shares = useMemo(() => incomeShares(data.budget, people), [data.budget, people]);
  const saving = save.state.kind === 'saving';

  // À l'ouverture, le clavier et le lecteur d'écran arrivent sur le formulaire.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // « Garder la ligne » : le clavier revient sur « Supprimer » au lieu de se perdre en haut de la page.
  const deleteRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  useEffect(() => {
    if (wasConfirming.current && !confirmingDelete) {
      deleteRef.current?.focus();
    }
    wasConfirming.current = confirmingDelete;
  }, [confirmingDelete]);

  function update<K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = lineFromDraft(draft, line?.id ?? newId());
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    if (await save.run(() => actions.saveBudgetLine(result.line))) {
      onDone();
    }
  }

  async function remove() {
    if (line !== null && (await save.run(() => actions.deleteBudgetLine(line.id)))) {
      onDone();
    }
  }

  // Pour l'épargne, les noms des comptes suivis viennent en premier.
  const accountNames =
    draft.kind === 'saving'
      ? data.accounts.filter((account) => account.type !== 'current' && account.closedFrom === undefined).map((a) => a.name)
      : [];
  const suggestions = [...new Set([...accountNames, ...SUGGESTIONS[draft.kind]])];
  const shared = draft.owner === SHARED;
  const [first, second] = people;
  const firstShare = parseSharePercent(draft.firstShare);

  return (
    <form className="form" onSubmit={submit} noValidate>
      <h3 ref={titleRef} tabIndex={-1} className="form-title">
        {line === null ? NEW_TITLES[draft.kind] : `Modifier « ${line.label} »`}
      </h3>
      <div className="form-row">
        <Field label="Nom" error={errors.label} hint={LABEL_HINTS[draft.kind]}>
          {(control) => (
            <>
              <input
                {...control}
                className="input"
                list={suggestionsId}
                autoComplete="off"
                value={draft.label}
                maxLength={TEXT_LIMITS.label}
                onChange={(event) => update('label', event.target.value)}
              />
              <datalist id={suggestionsId}>
                {suggestions.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field
          label="Montant par mois"
          error={errors.amount}
          hint="En euros. Pour un montant payé une fois par an, divisez-le par 12."
        >
          {(control) => (
            <input
              {...control}
              className="input input-narrow"
              inputMode="decimal"
              value={draft.amount}
              onChange={(event) => update('amount', event.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="form-row">
        <Field label="Nature">
          {(control) => (
            <select
              {...control}
              className="input"
              value={draft.kind}
              onChange={(event) => update('kind', event.target.value as BudgetKind)}
            >
              {(Object.keys(KIND_NAMES) as BudgetKind[])
                .filter((option) => option !== 'saving' || line?.kind === 'saving')
                .map((option) => (
                <option key={option} value={option}>
                  {KIND_NAMES[option]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="À qui ?">
          {(control) => (
            <select
              {...control}
              className="input"
              value={draft.owner}
              onChange={(event) => update('owner', event.target.value)}
            >
              {(people.length > 1 || shared) && <option value={SHARED}>Commun, partagé entre vous</option>}
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {shared && people.length > 1 && (
        <fieldset className="field budget-split">
          <legend className="field-label">Partage</legend>
          <div className="budget-split-options">
            {SPLIT_RULES.map((rule) => (
              <label key={rule} className="check">
                <input
                  type="radio"
                  name={splitName}
                  value={rule}
                  checked={draft.split === rule}
                  onChange={() => update('split', rule)}
                />
                <span>{splitRuleName(rule, people.length)}</span>
              </label>
            ))}
          </div>
          {draft.split === 'income' && (
            <p className="field-hint">
              {shares === null
                ? 'Aucun revenu saisi pour l’instant : partage à parts égales en attendant.'
                : `Aujourd’hui : ${people.map((person) => `${person.name} ${formatShare(shares.get(person.id) ?? 0)}`).join(', ')}, d’après les revenus du budget.`}
            </p>
          )}
        </fieldset>
      )}
      {shared && draft.split === 'custom' && first !== undefined && second !== undefined && (
        <Field
          label={`Part ${ofName(first.name)} (en %)`}
          error={errors.firstShare}
          hint={
            people.length > 2
              ? 'Le reste est partagé à parts égales entre les autres.'
              : firstShare === null
                ? `Le reste revient à ${second.name}.`
                : `${second.name} : ${formatAmountInput((1 - firstShare) * 100)} %.`
          }
        >
          {(control) => (
            <input
              {...control}
              className="input input-narrow"
              inputMode="decimal"
              value={draft.firstShare}
              onChange={(event) => update('firstShare', event.target.value)}
            />
          )}
        </Field>
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          Enregistrer
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Annuler
        </button>
        {line !== null &&
          (confirmingDelete ? (
            <>
              <button type="button" className="btn btn-danger" onClick={remove} disabled={saving} autoFocus>
                Confirmer la suppression
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmingDelete(false)}>
                Garder la ligne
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
