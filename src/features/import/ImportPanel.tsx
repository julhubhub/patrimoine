// Import de l'historique Excel : choisir le fichier, vérifier l'aperçu, puis enregistrer.
// Le fichier est lu dans le navigateur (src/import/) : il n'est envoyé nulle part. Seuls les personnes, comptes
// et soldes retenus sont écrits dans la base de la page. Décision : docs/DECISIONS.md (« Import de l'Excel »).
import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { Icon } from '../../components/Icon';
import { Field } from '../../components/forms';
import { importWrites } from '../../data/actions';
import { writeErrorMessage } from '../../data/store';
import { formatEuro } from '../../domain/money';
import { addMonths, formatMonthLong, formatMonthShort } from '../../domain/month';
import { ACCOUNT_TYPE_NAMES, ACCOUNT_TYPES, type AccountType } from '../../domain/types';
import { parseHistory, type ParsedHistory } from '../../import/history';
import {
  buildImportPlan,
  NEW_PERSON,
  suggestConvention,
  type ImportChoices,
  type ImportPlan,
  type PlannedAccount,
} from '../../import/plan';
import { readWorkbook } from '../../import/xlsx';
import { ImportError } from '../../import/zip';
import './import.css';

/** Au-delà, ce n'est sans doute pas le bon fichier : un classeur de suivi pèse quelques centaines de ko. */
const MAX_FILE_BYTES = 20 * 1024 * 1024;

const UNEXPECTED_READ_ERROR = 'Lecture du fichier impossible : erreur inattendue. Réessayez ; si cela continue, signalez-le.';

async function readHistory(file: File): Promise<ParsedHistory> {
  if (file.size > MAX_FILE_BYTES) {
    throw new ImportError('Ce fichier pèse plus de 20 Mo : ce n’est sans doute pas le bon classeur.');
  }
  return parseHistory(await readWorkbook(new Uint8Array(await file.arrayBuffer())));
}

const listFormatter = new Intl.ListFormat('fr', { type: 'conjunction' });

function count(value: number, word: string): string {
  return `${value} ${word}${value > 1 && !word.endsWith('s') ? 's' : ''}`;
}

interface Loaded {
  fileName: string;
  history: ParsedHistory;
}

type Run =
  | { kind: 'idle' }
  | { kind: 'writing'; done: number; total: number }
  | { kind: 'failed'; message: string }
  | { kind: 'done'; accounts: number; months: number };

/** Choisir le classeur, vérifier l'aperçu, importer. `onImported` est appelé une fois tout enregistré. */
export function ImportPanel({ onImported }: { onImported?: () => void }) {
  const { data, actions, today } = useApp();
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [choices, setChoices] = useState<ImportChoices>({ convention: 'start' });
  const [run, setRun] = useState<Run>({ kind: 'idle' });
  const previewTitle = useRef<HTMLHeadingElement>(null);
  const doneMessage = useRef<HTMLParagraphElement>(null);

  // L'aperçu se recalcule à chaque choix, et quand les données de la base changent.
  const planned = useMemo(() => {
    if (loaded === null) {
      return null;
    }
    try {
      return { plan: buildImportPlan(loaded.history, data, choices, today) };
    } catch (error) {
      if (error instanceof ImportError) {
        return { error: error.message };
      }
      throw error;
    }
  }, [loaded, data, choices, today]);

  useEffect(() => {
    if (loaded !== null) {
      previewTitle.current?.focus();
    }
  }, [loaded]);

  useEffect(() => {
    if (run.kind === 'done') {
      doneMessage.current?.focus();
    }
  }, [run.kind]);

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Vidé pour que choisir à nouveau le même fichier (corrigé entre-temps) le relise.
    input.value = '';
    if (file === undefined) {
      return;
    }
    setReading(true);
    setReadError(null);
    setLoaded(null);
    setRun({ kind: 'idle' });
    try {
      const history = await readHistory(file);
      setChoices({ convention: suggestConvention(history, today) });
      setLoaded({ fileName: file.name, history });
    } catch (error) {
      if (!(error instanceof ImportError)) {
        // Erreur imprévue : gardée dans la console pour comprendre, avec un message clair à l'écran.
        console.error(error);
      }
      setReadError(error instanceof ImportError ? error.message : UNEXPECTED_READ_ERROR);
    } finally {
      setReading(false);
    }
  }

  async function start(plan: ImportPlan) {
    const accounts = plan.accounts.filter((item) => item.isNew).map((item) => item.account);
    const writes = importWrites({ settings: plan.settings, accounts, months: plan.months });
    setRun({ kind: 'writing', done: 0, total: writes.length });
    try {
      await actions.writeAll(writes, (done, total) => setRun({ kind: 'writing', done, total }));
      setRun({ kind: 'done', accounts: accounts.length, months: plan.months.length });
      setLoaded(null);
      onImported?.();
    } catch (error) {
      setRun({ kind: 'failed', message: writeErrorMessage(error) });
    }
  }

  const writing = run.kind === 'writing';
  return (
    <div className="import">
      <p className="muted">
        Le fichier est lu dans ce navigateur, sans être envoyé ailleurs. Seuls les comptes et leurs soldes sont
        enregistrés, dans la base privée de cette page.
      </p>
      {!writing && (
        <div className="import-file">
          <label className="btn btn-secondary file-button">
            <Icon name="upload" size={18} />
            {loaded === null ? 'Choisir le fichier Excel' : 'Choisir un autre fichier'}
            <input
              type="file"
              className="sr-only"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={reading}
              onChange={chooseFile}
            />
          </label>
          <p className="field-hint">Format .xlsx. Depuis Google Sheets : Fichier → Télécharger → Microsoft Excel.</p>
        </div>
      )}
      {reading && (
        <p role="status" className="muted">
          Lecture du fichier…
        </p>
      )}
      {readError !== null && (
        <p className="field-error" role="alert">
          <Icon name="alert" size={16} />
          {readError}
        </p>
      )}
      {loaded !== null &&
        planned !== null &&
        ('error' in planned ? (
          <p className="field-error" role="alert">
            <Icon name="alert" size={16} />
            {planned.error}
          </p>
        ) : (
          <Preview
            fileName={loaded.fileName}
            history={loaded.history}
            plan={planned.plan}
            choices={choices}
            onChoices={setChoices}
            run={run}
            titleRef={previewTitle}
            onStart={() => void start(planned.plan)}
            onCancel={() => {
              setLoaded(null);
              setRun({ kind: 'idle' });
            }}
          />
        ))}
      {run.kind === 'done' && (
        <div className="import-done">
          <p ref={doneMessage} tabIndex={-1} className="save-ok">
            <Icon name="check" size={16} />
            Import terminé :{' '}
            {listFormatter.format(
              [
                run.accounts > 0 ? `${count(run.accounts, 'compte')} créé${run.accounts > 1 ? 's' : ''}` : null,
                run.months > 0 ? `${count(run.months, 'mois')} enregistré${run.months > 1 ? 's' : ''}` : null,
              ].filter((part) => part !== null),
            )}
            .
          </p>
          <a className="btn btn-secondary btn-small" href={routeHref('synthese')}>
            Voir la synthèse
          </a>
        </div>
      )}
    </div>
  );
}

interface PreviewProps {
  fileName: string;
  history: ParsedHistory;
  plan: ImportPlan;
  choices: ImportChoices;
  onChoices: (choices: ImportChoices) => void;
  run: Run;
  titleRef: RefObject<HTMLHeadingElement | null>;
  onStart: () => void;
  onCancel: () => void;
}

function Preview({ fileName, history, plan, choices, onChoices, run, titleRef, onStart, onCancel }: PreviewProps) {
  const titleId = useId();
  const writing = run.kind === 'writing';
  const firstMonth = plan.importedMonths[0];
  const lastMonth = plan.importedMonths.at(-1);
  const newAccounts = plan.accounts.filter((item) => item.isNew).length;
  const toImport = [
    newAccounts > 0 ? count(newAccounts, 'compte') : null,
    plan.months.length > 0 ? count(plan.months.length, 'mois') : null,
  ].filter((part) => part !== null);

  return (
    <section className="import-preview" aria-labelledby={titleId}>
      <h3 id={titleId} ref={titleRef} tabIndex={-1} className="form-title">
        Aperçu de « {fileName} »
      </h3>
      <p>
        Feuille « {history.sheetName} » : {count(plan.accounts.length, 'compte')}
        {firstMonth !== undefined && lastMonth !== undefined && (
          <>
            , {count(plan.importedMonths.length, 'mois')} de soldes, de fin {formatMonthLong(firstMonth)} à fin{' '}
            {formatMonthLong(lastMonth)}
          </>
        )}
        .
      </p>
      <fieldset className="import-fields" disabled={writing}>
        <ConventionChoice history={history} choices={choices} onChoices={onChoices} />
        <PeopleChoice plan={plan} choices={choices} onChoices={onChoices} />
        <AccountsChoice plan={plan} choices={choices} onChoices={onChoices} />
      </fieldset>
      <Totals plan={plan} />
      <Notes plan={plan} />
      {run.kind === 'failed' && (
        <p className="field-error" role="alert">
          <Icon name="alert" size={16} />
          {run.message} Ce qui a déjà été enregistré est gardé : relancez l’import pour compléter le reste.
        </p>
      )}
      {writing ? (
        <div className="progress-block">
          <p role="status">Enregistrement en cours… Gardez la page ouverte.</p>
          <progress max={run.total} value={run.done} aria-label="Avancement de l’import" />
          <p className="muted" aria-hidden="true">
            {run.done} sur {run.total}
          </p>
        </div>
      ) : (
        <div className="form-actions">
          {toImport.length > 0 ? (
            <button type="button" className="btn btn-primary" onClick={onStart}>
              Importer {listFormatter.format(toImport)}
            </button>
          ) : (
            <p className="save-ok">
              <Icon name="check" size={16} />
              Tout est déjà dans l’application : ce fichier n’apporte rien de nouveau.
            </p>
          )}
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Annuler
          </button>
        </div>
      )}
    </section>
  );
}

interface ChoiceProps {
  choices: ImportChoices;
  onChoices: (choices: ImportChoices) => void;
}

/** Une colonne « Capital décembre » : soldes du début de décembre (fin novembre) ou de la fin de décembre ? */
function ConventionChoice({ history, choices, onChoices }: ChoiceProps & { history: ParsedHistory }) {
  const name = useId();
  const last = history.columns.at(-1);
  if (last === undefined) {
    return null;
  }
  const month = formatMonthLong(last.labelMonth);
  const before = formatMonthLong(addMonths(last.labelMonth, -1));
  return (
    <fieldset className="field import-choice">
      <legend className="field-label">Que contient la colonne « {last.label} » ?</legend>
      <label className="check">
        <input
          type="radio"
          name={name}
          checked={choices.convention === 'start'}
          onChange={() => onChoices({ ...choices, convention: 'start' })}
        />
        <span>
          Les soldes du début de {month}, c’est-à-dire ceux de fin {before}
        </span>
      </label>
      <label className="check">
        <input
          type="radio"
          name={name}
          checked={choices.convention === 'end'}
          onChange={() => onChoices({ ...choices, convention: 'end' })}
        />
        <span>Les soldes de fin {month}</span>
      </label>
      <p className="field-hint">Chaque colonne est rangée dans le bilan de fin de mois qui lui correspond.</p>
    </fieldset>
  );
}

/** À qui reviennent les noms de la colonne « Personne ». */
function PeopleChoice({ plan, choices, onChoices }: ChoiceProps & { plan: ImportPlan }) {
  const { data } = useApp();
  const existing = data.settings?.people ?? [];
  if (plan.people.length === 0) {
    return null;
  }
  if (existing.length === 0) {
    return (
      <p>
        Personnes créées d’après la colonne « Personne » :{' '}
        {listFormatter.format(plan.people.map((mapping) => mapping.fileName))}.
      </p>
    );
  }
  return (
    <div className="import-choice">
      {plan.people.map((mapping) => (
        <Field key={mapping.key} label={`« ${mapping.fileName} » dans le fichier`}>
          {(control) => (
            <select
              {...control}
              className="input input-narrow"
              value={mapping.isNew ? NEW_PERSON : mapping.personId}
              onChange={(event) =>
                onChoices({ ...choices, people: { ...choices.people, [mapping.key]: event.target.value } })
              }
            >
              {existing.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
              <option value={NEW_PERSON}>Nouvelle personne : {mapping.fileName}</option>
            </select>
          )}
        </Field>
      ))}
    </div>
  );
}

function AccountsChoice({ plan, choices, onChoices }: ChoiceProps & { plan: ImportPlan }) {
  const titleId = useId();
  return (
    <div className="import-choice">
      <p id={titleId} className="field-label">
        Comptes
      </p>
      <ul className="import-accounts" aria-labelledby={titleId}>
        {plan.accounts.map((item) => (
          <AccountItem
            key={item.account.id}
            item={item}
            onType={(type) => onChoices({ ...choices, types: { ...choices.types, [item.account.id]: type } })}
            onLock={(date) =>
              onChoices({ ...choices, lockedUntil: { ...choices.lockedUntil, [item.account.id]: date } })
            }
          />
        ))}
      </ul>
    </div>
  );
}

interface AccountItemProps {
  item: PlannedAccount;
  onType: (type: AccountType) => void;
  onLock: (date: string) => void;
}

function AccountItem({ item, onType, onLock }: AccountItemProps) {
  const nameId = useId();
  const { account } = item;
  const period =
    item.firstMonth === item.lastMonth
      ? formatMonthShort(item.firstMonth)
      : `${formatMonthShort(item.firstMonth)} → ${formatMonthShort(item.lastMonth)}`;
  const meta = [account.institution, period].filter(Boolean).join(' · ');
  const lockable = account.type === 'employee_savings' || account.type === 'retirement';
  return (
    <li className="import-account" role="group" aria-labelledby={nameId}>
      <div>
        <p id={nameId} className="import-account-name">
          {account.name} <span className="muted">· {item.ownerName}</span>
        </p>
        <p className="import-account-meta">{meta}</p>
      </div>
      <p className="import-account-balance">
        <span className="sr-only">Dernier solde : </span>
        {formatEuro(item.lastBalance)}
      </p>
      {item.isNew ? (
        <div className="import-account-fields">
          <Field label="Type">
            {(control) => (
              <select
                {...control}
                className="input"
                value={account.type}
                onChange={(event) => {
                  const type = ACCOUNT_TYPES.find((option) => option === event.target.value);
                  if (type !== undefined) {
                    onType(type);
                  }
                }}
              >
                {ACCOUNT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {ACCOUNT_TYPE_NAMES[type]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {lockable && (
            <Field
              label="Bloqué jusqu’au"
              optional
              hint={account.type === 'retirement' ? 'Vide : bloqué jusqu’à la retraite.' : 'Vide : disponible.'}
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  className="input"
                  value={account.lockedUntil ?? ''}
                  onChange={(event) => onLock(event.target.value)}
                />
              )}
            </Field>
          )}
        </div>
      ) : (
        <p className="import-account-known muted">Déjà dans l’application : seuls ses soldes sont complétés.</p>
      )}
    </li>
  );
}

function Totals({ plan }: { plan: ImportPlan }) {
  const first = plan.totals[0];
  const last = plan.totals.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  return (
    <div>
      <dl className="import-totals">
        <div className="import-total">
          <dt>Patrimoine fin {formatMonthLong(first.month)}</dt>
          <dd>{formatEuro(first.total)}</dd>
        </div>
        {last !== first && (
          <div className="import-total">
            <dt>Patrimoine fin {formatMonthLong(last.month)}</dt>
            <dd>{formatEuro(last.total)}</dd>
          </div>
        )}
      </dl>
      <details className="table-view">
        <summary>Voir le total de chaque mois</summary>
        <table className="data-table">
          <caption className="sr-only">Patrimoine total à la fin de chaque mois importé</caption>
          <thead>
            <tr>
              <th scope="col">Fin de mois</th>
              <th scope="col">Patrimoine</th>
            </tr>
          </thead>
          <tbody>
            {plan.totals.map((point) => (
              <tr key={point.month}>
                <th scope="row">{formatMonthLong(point.month)}</th>
                <td>{formatEuro(point.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** Les mois déjà enregistrés qui vont changer : listés s'ils sont peu nombreux, sinon résumés. */
function replacedMonthsText(months: readonly string[]): string {
  const first = months[0];
  const last = months.at(-1);
  if (months.length > 3 && first !== undefined && last !== undefined) {
    return `${months.length} mois déjà enregistrés seront modifiés, de ${formatMonthLong(first)} à ${formatMonthLong(last)}.`;
  }
  return `Ces mois déjà enregistrés seront modifiés : ${listFormatter.format(months.map(formatMonthLong))}.`;
}

function Notes({ plan }: { plan: ImportPlan }) {
  if (plan.warnings.length === 0 && plan.replacedMonths.length === 0) {
    return null;
  }
  return (
    <ul className="import-notes" aria-label="À savoir avant d’importer">
      {plan.replacedMonths.length > 0 && (
        <li className="import-note is-strong">
          <Icon name="alert" size={16} />
          <span>
            {replacedMonthsText(plan.replacedMonths)} Pour les comptes du fichier, ses soldes remplacent ceux
            enregistrés.
          </span>
        </li>
      )}
      {plan.warnings.map((warning) => (
        <li key={warning} className="import-note">
          <Icon name="info" size={16} />
          <span>{warning}</span>
        </li>
      ))}
    </ul>
  );
}
