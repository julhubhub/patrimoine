import { useId, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { Icon } from '../../components/Icon';
import { Field, PageHead, SaveStatus, useSaveAction } from '../../components/forms';
import { eraseAllWrites } from '../../data/actions';
import { TEXT_LIMITS } from '../../data/codec';
import { writeErrorMessage } from '../../data/store';
import { formatEuro } from '../../domain/money';
import { formatMonthLong, monthOf } from '../../domain/month';
import { isClosedAt } from '../../domain/networth';
import { ofName } from '../../domain/text';
import { LIQUIDITY_LABELS,
  ACCOUNT_TYPE_NAMES,
  type Account,
  type HouseholdSettings,
  type Person,
} from '../../domain/types';
import { ImportPanel } from '../import/ImportPanel';
import { AccountForm } from './AccountForm';
import { GameSection } from './GameSection';
import { ProfileSection } from './ProfileSection';
import './settings.css';

/** Écran « Réglages » : les comptes suivis, l'import de l'Excel, les personnes, le profil, l'effacement. */
export function SettingsPage() {
  const { data, canWrite } = useApp();
  const settings = data.settings;
  if (settings === null) {
    return null;
  }
  return (
    <div className="stack">
      <PageHead title="Réglages" intro="Les comptes suivis, les personnes et votre profil pour les conseils." />
      <AccountsSection />
      {canWrite && <ImportSection />}
      <PeopleSection settings={settings} />
      <ProfileSection settings={settings} />
      <GameSection />
      {canWrite && <EraseSection />}
    </div>
  );
}

// ——— Import de l'Excel ———

function ImportSection() {
  const titleId = useId();
  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Importer l’historique Excel
        </h2>
      </div>
      <div className="card-stack">
        <p>
          Reprend les soldes de chaque mois depuis votre classeur. Un compte déjà présent est complété, pas dupliqué :
          réimporter le même fichier ne change rien.
        </p>
        <ImportPanel />
      </div>
    </section>
  );
}

// ——— Effacer toutes les données ———

const ERASE_WORD = 'EFFACER';

function EraseSection() {
  const { actions, raw } = useApp();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | undefined>();
  const confirmed = word.trim().toUpperCase() === ERASE_WORD;

  async function erase(event: FormEvent) {
    event.preventDefault();
    if (!confirmed) {
      setError(`Écrivez ${ERASE_WORD} pour confirmer.`);
      return;
    }
    const writes = eraseAllWrites(raw);
    setError(undefined);
    setProgress({ done: 0, total: writes.length });
    try {
      // Les réglages sont effacés en dernier : l'écran de premier lancement s'affiche alors de lui-même.
      await actions.writeAll(writes, (done, total) => setProgress({ done, total }));
    } catch (failure) {
      setProgress(null);
      setError(writeErrorMessage(failure));
    }
  }

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Effacer toutes les données
        </h2>
      </div>
      <p>
        Pour repartir de zéro, par exemple avant de réimporter le fichier Excel. Tout disparaît pour vous deux :
        personnes, comptes, bilans, budget, objectifs et analyses.
      </p>
      {open ? (
        <form className="form erase-confirm" onSubmit={erase} noValidate>
          <p>
            <strong>C’est définitif :</strong> rien ne pourra être récupéré.
          </p>
          <Field label={`Pour confirmer, écrivez ${ERASE_WORD}`} error={error}>
            {(control) => (
              <input
                {...control}
                className="input input-narrow"
                value={word}
                autoComplete="off"
                // Le champ vient d'apparaître après un clic sur « Effacer toutes les données… » : le curseur y va.
                autoFocus
                disabled={progress !== null}
                onChange={(event) => setWord(event.target.value)}
              />
            )}
          </Field>
          {progress === null ? (
            <div className="form-actions">
              <button type="submit" className="btn btn-danger">
                <Icon name="trash" size={18} />
                Effacer définitivement
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setOpen(false);
                  setWord('');
                  setError(undefined);
                }}
              >
                Annuler
              </button>
            </div>
          ) : (
            <div className="progress-block">
              <p role="status">Effacement en cours… Gardez la page ouverte.</p>
              <progress max={progress.total} value={progress.done} aria-label="Avancement de l’effacement" />
            </div>
          )}
        </form>
      ) : (
        <div className="card-actions">
          <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
            Effacer toutes les données…
          </button>
        </div>
      )}
    </section>
  );
}

// ——— Comptes ———

function AccountsSection() {
  const { data, canWrite, today } = useApp();
  const titleId = useId();
  // Compte en cours de modification : son identifiant, « new » pour un ajout, null sinon.
  const [editing, setEditing] = useState<string | null>(null);
  const month = monthOf(today);
  const people = data.settings?.people ?? [];

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Comptes suivis
        </h2>
        <p className="card-sub">{data.accounts.length} au total</p>
      </div>
      {data.accounts.length === 0 && (
        <p className="muted">
          Aucun compte pour l’instant. Ajoutez vos comptes un par un : livrets, comptes courants, placements…
        </p>
      )}
      <div className="owner-groups">
        {people.map((person) => {
          const accounts = data.accounts
            .filter((account) => account.ownerId === person.id)
            .sort((a, b) => Number(isClosedAt(a, month)) - Number(isClosedAt(b, month)) || a.name.localeCompare(b.name, 'fr'));
          if (accounts.length === 0) {
            return null;
          }
          return (
            <section key={person.id} aria-label={`Comptes ${ofName(person.name)}`}>
              <h3 className="group-title">{person.name}</h3>
              <ul className="settings-list">
                {accounts.map((account) =>
                  editing === account.id ? (
                    <li key={account.id} className="settings-item is-editing">
                      <AccountForm account={account} onDone={() => setEditing(null)} />
                    </li>
                  ) : (
                    <AccountItem
                      key={account.id}
                      account={account}
                      closed={isClosedAt(account, month)}
                      onEdit={canWrite ? () => setEditing(account.id) : undefined}
                    />
                  ),
                )}
              </ul>
            </section>
          );
        })}
        <OrphanAccounts people={people} accounts={data.accounts} />
      </div>
      {canWrite &&
        (editing === 'new' ? (
          <div className="settings-item is-editing">
            <AccountForm account={null} onDone={() => setEditing(null)} />
          </div>
        ) : (
          <div className="card-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setEditing('new')}>
              <Icon name="plus" size={18} />
              Ajouter un compte
            </button>
          </div>
        ))}
    </section>
  );
}

function AccountItem({ account, closed, onEdit }: { account: Account; closed: boolean; onEdit?: () => void }) {
  const details = [account.institution, ACCOUNT_TYPE_NAMES[account.type]].filter(Boolean).join(' · ');
  const tags: string[] = [];
  if (account.closedFrom !== undefined) {
    tags.push(`Clôturé en ${formatMonthLong(account.closedFrom)}`);
  }
  if (account.lockedUntil !== undefined) {
    tags.push(`Bloqué jusqu’en ${formatMonthLong(account.lockedUntil.slice(0, 7))}`);
  }
  if (account.liquidity !== undefined) {
    tags.push(`Disponibilité : ${LIQUIDITY_LABELS[account.liquidity].toLowerCase()}`);
  }
  if (account.employerStock === true) {
    tags.push('Actions de l’employeur');
  }
  if (account.monthlyContribution !== undefined) {
    tags.push(`${formatEuro(account.monthlyContribution)} / mois prévus`);
  }
  return (
    <li className={closed ? 'settings-item is-closed' : 'settings-item'}>
      <div className="settings-item-text">
        <p className="settings-item-name">{account.name}</p>
        <p className="settings-item-meta">{details}</p>
        {tags.length > 0 && (
          <ul className="tags" aria-label="Particularités">
            {tags.map((tag) => (
              <li key={tag} className="tag">
                {tag}
              </li>
            ))}
          </ul>
        )}
      </div>
      {onEdit !== undefined && (
        <button type="button" className="btn btn-ghost btn-small" onClick={onEdit}>
          Modifier<span className="sr-only"> {account.name}</span>
        </button>
      )}
    </li>
  );
}

/** Comptes dont le titulaire n'existe plus : affichés à part pour pouvoir les réattribuer. */
function OrphanAccounts({ people, accounts }: { people: Person[]; accounts: Account[] }) {
  const known = new Set(people.map((person) => person.id));
  const orphans = accounts.filter((account) => !known.has(account.ownerId));
  if (orphans.length === 0) {
    return null;
  }
  return (
    <p className="field-error">
      <Icon name="alert" size={16} />
      {orphans.length} compte(s) sans titulaire connu : {orphans.map((account) => account.name).join(', ')}.
    </p>
  );
}

// ——— Personnes ———

function PeopleSection({ settings }: { settings: HouseholdSettings }) {
  const { canWrite } = useApp();
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Vous
        </h2>
      </div>
      {editing ? (
        <PeopleForm settings={settings} onDone={() => setEditing(false)} />
      ) : (
        <>
          <ul className="settings-list">
            {settings.people.map((person) => (
              <li key={person.id} className="settings-item">
                <div className="settings-item-text">
                  <p className="settings-item-name">{person.name}</p>
                  <p className="settings-item-meta">
                    {person.birthYear === undefined ? 'Année de naissance non renseignée' : `Né(e) en ${person.birthYear}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {canWrite && (
            <div className="card-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
                Modifier
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function PeopleForm({ settings, onDone }: { settings: HouseholdSettings; onDone: () => void }) {
  const { actions, today } = useApp();
  const [rows, setRows] = useState(() =>
    settings.people.map((person) => ({ ...person, year: person.birthYear === undefined ? '' : String(person.birthYear) })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSaveAction();
  const thisYear = today.getFullYear();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const people: Person[] = rows.map((row) => {
      const name = row.name.trim();
      if (name === '') {
        nextErrors[`${row.id}-name`] = 'Le prénom ne peut pas être vide.';
      }
      const yearText = row.year.trim();
      const year = Number(yearText);
      if (yearText !== '' && !(Number.isInteger(year) && year >= 1900 && year <= thisYear)) {
        nextErrors[`${row.id}-year`] = `Une année entre 1900 et ${thisYear}.`;
      }
      // Le reste de la fiche (avatar, compte claude.ai relié) est gardé tel quel.
      const kept: Person = { ...settings.people.find((person) => person.id === row.id), id: row.id, name };
      delete kept.birthYear;
      return yearText === '' ? kept : { ...kept, birthYear: year };
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    if (await save.run(() => actions.saveSettings({ ...settings, people }))) {
      onDone();
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {rows.map((row, index) => (
        <div key={row.id} className="form-row">
          <Field label={`Prénom ${index + 1}`} error={errors[`${row.id}-name`]}>
            {(control) => (
              <input
                {...control}
                className="input"
                value={row.name}
                maxLength={TEXT_LIMITS.name}
                onChange={(event) =>
                  setRows((current) => current.map((item) => (item.id === row.id ? { ...item, name: event.target.value } : item)))
                }
              />
            )}
          </Field>
          <Field
            label="Année de naissance"
            optional
            error={errors[`${row.id}-year`]}
            hint="Sert à adapter les conseils à l’âge."
          >
            {(control) => (
              <input
                {...control}
                className="input"
                inputMode="numeric"
                value={row.year}
                maxLength={4}
                onChange={(event) =>
                  setRows((current) => current.map((item) => (item.id === row.id ? { ...item, year: event.target.value } : item)))
                }
              />
            )}
          </Field>
        </div>
      ))}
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
