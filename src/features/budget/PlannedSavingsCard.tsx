// Carte « Épargne prévue » du Budget : le versement mensuel prévu de chaque compte, la seule source de l'épargne
// prévue (budget, projections, bilan du mois). Les anciennes lignes d'épargne du budget s'y règlent une à une.
import { useId, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { Field, SaveStatus, useSaveAction } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { legacySavings, type LegacySaving } from '../../domain/budget';
import { formatAmountInput, formatEuroCents } from '../../domain/money';
import { monthOf } from '../../domain/month';
import { isClosedAt } from '../../domain/networth';
import { ACCOUNT_TYPE_LABELS, SHARED, type Account, type Person } from '../../domain/types';
import { accountsWithoutContribution, contributionFromInput, withContribution } from './contributionDraft';

/** Ce qui est ouvert dans la carte : un versement, l'ajout d'un versement, ou une ancienne ligne à régler. */
export type SavingsEditing = { contribution: string } | { addContribution: true } | { legacy: string };

interface PlannedSavingsCardProps {
  people: readonly Person[];
  editing: SavingsEditing | null;
  /** Absent en lecture seule : ni ajout ni modification. */
  onEditingChange?: (editing: SavingsEditing | null) => void;
}

export function PlannedSavingsCard({ people, editing, onEditingChange }: PlannedSavingsCardProps) {
  const { data, today } = useApp();
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const month = monthOf(today);
  const isOpen = (account: Account) => !isClosedAt(account, month);
  const funded = data.accounts.filter((account) => isOpen(account) && (account.monthlyContribution ?? 0) > 0);
  const legacy = legacySavings(data, month);
  const counted = legacy.filter((item) => item.coveredBy === null);
  const totalCents =
    funded.reduce((sum, account) => sum + Math.round((account.monthlyContribution ?? 0) * 100), 0) +
    counted.reduce((sum, item) => sum + Math.round(item.line.amount * 100), 0);
  const candidates = accountsWithoutContribution(data.accounts, isOpen);
  const known = new Set(people.map((person) => person.id));
  const groups = [
    ...people.map((person) => ({
      key: person.id,
      title: person.name,
      accounts: funded.filter((account) => account.ownerId === person.id),
    })),
    { key: 'inconnu', title: 'Personne inconnue', accounts: funded.filter((account) => !known.has(account.ownerId)) },
  ].filter((group) => group.accounts.length > 0);

  // Formulaire fermé : on revient au titre de la carte, pour ne pas perdre le clavier.
  function close() {
    onEditingChange?.(null);
    titleRef.current?.focus();
  }

  return (
    <section className="card budget-section" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className="card-title">
          Épargne prévue
        </h2>
        {totalCents > 0 && <p className="card-sub">{formatEuroCents(totalCents / 100)} par mois</p>}
      </div>
      <p className="muted savings-intro">
        Le versement mensuel prévu de chaque compte. Il sert au budget, aux projections des objectifs et au bilan du
        mois : on le change ici ou dans les Réglages, c’est le même chiffre.
      </p>
      {funded.length === 0 && legacy.length === 0 && editing === null && (
        <p className="muted">Aucun versement prévu pour l’instant : livret, assurance-vie, épargne salariale…</p>
      )}
      {groups.length > 0 && (
        <div className="budget-groups">
          {groups.map((group) => (
            <div key={group.key}>
              <h3 className="group-title">{group.title}</h3>
              <ul className="budget-list">
                {group.accounts.map((account) =>
                  editing !== null && 'contribution' in editing && editing.contribution === account.id ? (
                    <li key={account.id} className="budget-item is-editing">
                      <ContributionForm account={account} onDone={close} />
                    </li>
                  ) : (
                    <li key={account.id} className="budget-item">
                      <p className="budget-item-name">{account.name}</p>
                      <div className="budget-item-side">
                        <p className="budget-item-amount">{formatEuroCents(account.monthlyContribution ?? 0)}</p>
                        {onEditingChange !== undefined && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            onClick={() => onEditingChange({ contribution: account.id })}
                          >
                            Modifier<span className="sr-only"> le versement {account.name}</span>
                          </button>
                        )}
                      </div>
                      {/* Le type, seulement s'il dit autre chose que le nom (pas « PEA » sous « PEA »). */}
                      {ACCOUNT_TYPE_LABELS[account.type] !== account.name && (
                        <p className="budget-item-meta">{ACCOUNT_TYPE_LABELS[account.type]}</p>
                      )}
                    </li>
                  ),
                )}
              </ul>
            </div>
          ))}
        </div>
      )}
      {legacy.length > 0 && (
        <LegacyBlock
          legacy={legacy}
          people={people}
          accounts={data.accounts.filter((account) => account.type !== 'current' && isOpen(account))}
          editing={editing}
          onEditingChange={onEditingChange}
          onDone={close}
        />
      )}
      {onEditingChange !== undefined &&
        (editing !== null && 'addContribution' in editing ? (
          <div className="budget-item is-editing">
            <ContributionForm account={null} candidates={candidates} onDone={close} />
          </div>
        ) : (
          candidates.length > 0 && (
            <div className="card-actions">
              <button type="button" className="btn btn-secondary" onClick={() => onEditingChange({ addContribution: true })}>
                <Icon name="plus" size={18} />
                Ajouter un versement
              </button>
            </div>
          )
        ))}
    </section>
  );
}

interface ContributionFormProps {
  /** Le compte dont on change le versement, ou null pour choisir le compte (ajout). */
  account: Account | null;
  candidates?: readonly Account[];
  onDone: () => void;
}

function ContributionForm({ account, candidates = [], onDone }: ContributionFormProps) {
  const { data, actions } = useApp();
  const save = useSaveAction();
  const [accountId, setAccountId] = useState(account?.id ?? candidates[0]?.id ?? '');
  const [text, setText] = useState(account?.monthlyContribution === undefined ? '' : formatAmountInput(account.monthlyContribution));
  const [error, setError] = useState<string | undefined>(undefined);
  const saving = save.state.kind === 'saving';
  const nameOf = (ownerId: string) => data.settings?.people.find((person) => person.id === ownerId)?.name;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const target = data.accounts.find((candidate) => candidate.id === accountId);
    const result = contributionFromInput(text);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    if (target === undefined || (account === null && result.amount === null)) {
      setError(target === undefined ? 'Choisissez un compte.' : 'Indiquez le montant versé chaque mois.');
      return;
    }
    setError(undefined);
    if (await save.run(() => actions.saveAccount(withContribution(target, result.amount)))) {
      onDone();
    }
  }

  async function remove() {
    if (account !== null && (await save.run(() => actions.saveAccount(withContribution(account, null))))) {
      onDone();
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <h3 className="group-title">{account === null ? 'Nouveau versement prévu' : `Versement prévu : ${account.name}`}</h3>
      <div className="form-row">
        {account === null && (
          <Field label="Compte">
            {(control) => (
              <select {...control} className="input" value={accountId} onChange={(event) => setAccountId(event.target.value)}>
                {candidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                    {nameOf(candidate.ownerId) === undefined ? '' : ` (${nameOf(candidate.ownerId)})`}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        <Field label="Montant par mois" hint="En euros. Vide ou 0 : plus de versement prévu." error={error}>
          {(control) => (
            <input
              {...control}
              className="input input-narrow"
              inputMode="decimal"
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          Enregistrer
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Annuler
        </button>
        {account !== null && (
          <button type="button" className="btn btn-ghost" onClick={remove} disabled={saving}>
            <Icon name="trash" size={18} />
            Retirer le versement
          </button>
        )}
        <SaveStatus state={save.state} />
      </div>
    </form>
  );
}

interface LegacyBlockProps {
  legacy: readonly LegacySaving[];
  people: readonly Person[];
  accounts: readonly Account[];
  editing: SavingsEditing | null;
  onEditingChange?: (editing: SavingsEditing | null) => void;
  onDone: () => void;
}

/** Les anciennes lignes d'épargne du budget : chacune se rattache à un compte ou se supprime. */
function LegacyBlock({ legacy, people, accounts, editing, onEditingChange, onDone }: LegacyBlockProps) {
  const ownerName = (owner: string) =>
    owner === SHARED ? 'Commun' : (people.find((person) => person.id === owner)?.name ?? 'Personne inconnue');
  return (
    <div className="legacy-savings">
      <h3 className="group-title">Anciennes lignes d’épargne à régler</h3>
      <p className="budget-note">
        <Icon name="info" size={16} />
        <span>
          Saisies avant que l’épargne prévue passe par les comptes. Rattachez chacune à son compte (son montant devient le
          versement du compte), ou supprimez-la. Une ligne qui porte le nom d’un compte ayant déjà un versement n’est plus
          comptée, pour ne rien compter deux fois.
        </span>
      </p>
      <ul className="budget-list">
        {legacy.map((item) =>
          editing !== null && 'legacy' in editing && editing.legacy === item.line.id ? (
            <li key={item.line.id} className="budget-item is-editing">
              <LegacyForm item={item} accounts={accounts} onDone={onDone} />
            </li>
          ) : (
            <li key={item.line.id} className="budget-item">
              <p className="budget-item-name">{item.line.label}</p>
              <div className="budget-item-side">
                <p className="budget-item-amount">{formatEuroCents(item.line.amount)}</p>
                {onEditingChange !== undefined && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => onEditingChange({ legacy: item.line.id })}
                  >
                    Régler<span className="sr-only"> la ligne {item.line.label}</span>
                  </button>
                )}
              </div>
              <p className="budget-item-meta">
                {ownerName(item.line.owner)} ·{' '}
                {item.coveredBy === null
                  ? 'comptée dans l’épargne prévue'
                  : `doublon du versement de « ${item.coveredBy.name} » (${formatEuroCents(item.coveredBy.monthlyContribution ?? 0)}), plus comptée`}
              </p>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

function LegacyForm({ item, accounts, onDone }: { item: LegacySaving; accounts: readonly Account[]; onDone: () => void }) {
  const { actions } = useApp();
  const save = useSaveAction();
  const { line, coveredBy } = item;
  // Par défaut : le compte qui porte déjà la ligne, sinon un compte du même titulaire.
  const preferred = coveredBy ?? accounts.find((account) => account.ownerId === line.owner) ?? accounts[0];
  const [accountId, setAccountId] = useState(preferred?.id ?? '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const saving = save.state.kind === 'saving';
  const target = accounts.find((account) => account.id === accountId);

  async function attach(event: FormEvent) {
    event.preventDefault();
    if (target === undefined) {
      return;
    }
    // Deux écritures : le versement du compte, puis la suppression de la ligne. Si la seconde échoue,
    // la ligne devient un doublon du compte (plus comptée) et peut être supprimée ensuite.
    const done = await save.run(async () => {
      await actions.saveAccount(withContribution(target, line.amount));
      await actions.deleteBudgetLine(line.id);
    });
    if (done) {
      onDone();
    }
  }

  async function remove() {
    if (await save.run(() => actions.deleteBudgetLine(line.id))) {
      onDone();
    }
  }

  const current = target?.monthlyContribution;
  return (
    <form className="form" onSubmit={attach} noValidate>
      <h3 className="group-title">
        Régler « {line.label} » ({formatEuroCents(line.amount)} par mois)
      </h3>
      {accounts.length > 0 ? (
        <Field
          label="Rattacher au compte"
          hint={
            current === undefined
              ? `Le compte aura un versement prévu de ${formatEuroCents(line.amount)} par mois.`
              : `Le versement actuel du compte (${formatEuroCents(current)}) sera remplacé par ${formatEuroCents(line.amount)}.`
          }
        >
          {(control) => (
            <select {...control} className="input" value={accountId} onChange={(event) => setAccountId(event.target.value)}>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : (
        <p className="muted">Aucun compte d’épargne ouvert : ajoutez d’abord le compte dans les Réglages.</p>
      )}
      <div className="form-actions">
        {accounts.length > 0 && (
          <button type="submit" className="btn btn-primary" disabled={saving}>
            Rattacher
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Annuler
        </button>
        {confirmingDelete ? (
          <>
            <button type="button" className="btn btn-danger" onClick={remove} disabled={saving} autoFocus>
              Confirmer la suppression
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmingDelete(false)}>
              Garder la ligne
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmingDelete(true)}>
            <Icon name="trash" size={18} />
            Supprimer la ligne
          </button>
        )}
        <SaveStatus state={save.state} />
      </div>
    </form>
  );
}
