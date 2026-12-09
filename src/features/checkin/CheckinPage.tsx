// Écran « Bilan » : la mise à jour des soldes de fin de mois, en deux minutes.
import { useId, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { useGameOn } from '../../app/gameSetting';
import { routeHref } from '../../app/routes';
import { saveSpace, spaceOf, useRememberedSpace } from '../../app/space';
import { SegmentedControl } from '../../components/SegmentedControl';
import { MonthCard } from '../adventure/MonthCard';
import { NoteCard } from './NoteCard';
import { Field, MONTH_NAMES, MonthSelect, PageHead, SaveStatus, useSaveAction, type FieldControlProps } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/States';
import {
  buildMonthRecord,
  checkinLines,
  defaultCheckinMonth,
  monthBreakdown,
  personDoneAt,
  withMonthRecord,
  withPersonDone,
  type CheckinLine,
  type MonthBreakdown,
} from '../../domain/checkin';
import { formatEuro, formatSignedEuro, parseAmountInput } from '../../domain/money';
import { addMonths, formatMonthLong, isMonthKey, monthOf, type MonthKey } from '../../domain/month';
import { ofName } from '../../domain/text';
import type { MonthRecord, Person } from '../../domain/types';
import {
  looksForgotten,
  readCheckin,
  textsFor,
  type CheckinEdits,
  type CheckinErrors,
  type CheckinTexts,
} from './checkinDraft';
import './checkin.css';

/** « 2026-11 » → « novembre ». */
function monthName(month: MonthKey): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? month;
}

interface LineGroup {
  key: string;
  title: string;
  label: string;
  lines: CheckinLine[];
}

// Comptes regroupés par personne, comme dans les réglages ; les comptes sans titulaire connu à la fin.
function groupLines(lines: readonly CheckinLine[], people: readonly Person[]): LineGroup[] {
  const byName = (a: CheckinLine, b: CheckinLine) => a.account.name.localeCompare(b.account.name, 'fr');
  const groups: LineGroup[] = people.map((person) => ({
    key: person.id,
    title: person.name,
    label: `Comptes ${ofName(person.name)}`,
    lines: lines.filter((line) => line.account.ownerId === person.id).sort(byName),
  }));
  const orphans = lines.filter((line) => !people.some((person) => person.id === line.account.ownerId));
  if (orphans.length > 0) {
    groups.push({ key: 'orphans', title: 'Autres comptes', label: 'Autres comptes', lines: orphans.sort(byName) });
  }
  return groups.filter((group) => group.lines.length > 0);
}

function recordStatus(record: MonthRecord | undefined): string {
  if (record === undefined) {
    return 'Pas encore enregistré : les montants proposés sont les derniers soldes connus. Changez seulement ce qui a bougé.';
  }
  if (record.source === 'import') {
    return 'Mois repris de l’Excel. Vous pouvez le compléter, par exemple avec les versements.';
  }
  const date = new Date(record.savedAt);
  return Number.isNaN(date.getTime())
    ? 'Bilan déjà enregistré.'
    : `Bilan enregistré le ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.`;
}

// Où en est chaque partie du bilan : « Alex : validée le 2 décembre · Sam : à faire ».
function partsStatus(record: MonthRecord | undefined, people: readonly Person[]): string {
  return people
    .map((person) => {
      const at = personDoneAt(record, person.id);
      const date = at === null ? null : new Date(at);
      if (date === null) {
        return `${person.name} : à faire`;
      }
      return Number.isNaN(date.getTime())
        ? `${person.name} : validée`
        : `${person.name} : validée le ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
    })
    .join(' · ');
}

/**
 * `initialMonth` : mois demandé par l'adresse (« #/bilan/2026-10 », depuis le rappel d'un mois sans bilan).
 * `initialPerson` : partie du bilan demandée (« #/bilan/2026-10/p2 », depuis l'espace d'une personne au QG).
 */
export function CheckinPage({ initialMonth, initialPerson = null }: { initialMonth: string | null; initialPerson?: string | null }) {
  const { data, actions, canWrite, today, viewerId } = useApp();
  const [month, setMonth] = useState<MonthKey>(() =>
    initialMonth !== null && isMonthKey(initialMonth) ? initialMonth : defaultCheckinMonth(today),
  );
  const people = data.settings?.people ?? [];
  const remembered = useRememberedSpace();
  // Chacun sa partie : les comptes d'une seule personne à la fois, validés par elle.
  const [personId, setPersonId] = useState<string | null>(() =>
    initialPerson !== null && people.some((person) => person.id === initialPerson)
      ? initialPerson
      : spaceOf(people, viewerId, remembered),
  );
  const [edits, setEdits] = useState<CheckinEdits>({});
  const [errors, setErrors] = useState<CheckinErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const save = useSaveAction();
  const gameOn = useGameOn();
  // Carte du mois ouverte après l'enregistrement (null : fermée).
  const [cardMonth, setCardMonth] = useState<MonthKey | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const currentMonth = monthOf(today);

  if (data.accounts.length === 0) {
    return (
      <div className="stack">
        <PageHead title="Bilan du mois" />
        <EmptyState
          title="Aucun compte à mettre à jour"
          actions={
            canWrite ? (
              <a className="btn btn-primary" href={routeHref('reglages')}>
                Ajouter nos comptes
              </a>
            ) : undefined
          }
        >
          Le bilan du mois sert à mettre à jour le solde de chaque compte. Ajoutez d’abord vos comptes dans les
          réglages.
        </EmptyState>
      </div>
    );
  }

  const record = data.months.find((item) => item.month === month);
  const allGroups = groupLines(checkinLines(data.accounts, data.months, month), people);
  const split = people.length > 1 && personId !== null;
  // Les comptes sans titulaire connu restent visibles dans chaque partie.
  const groups = split ? allGroups.filter((group) => group.key === personId || group.key === 'orphans') : allGroups;
  const lines = groups.flatMap((group) => group.lines);
  const person = people.find((item) => item.id === personId);
  // Aperçu : le bilan tel qu'il serait enregistré maintenant (cases illisibles comptées comme vides).
  const draft = buildMonthRecord(month, readCheckin(lines, edits).entries, '', record);
  const breakdown = monthBreakdown(data.accounts, withMonthRecord(data.months, draft), month);
  const isFuture = month > currentMonth;
  const firstYear = Number((data.months[0]?.month ?? currentMonth).slice(0, 4));

  function changePerson(next: string) {
    setPersonId(next);
    saveSpace(next);
    setEdits({});
    setErrors({});
    setFormError(null);
    save.reset();
  }

  function changeMonth(next: MonthKey) {
    setMonth(next);
    setEdits({});
    setErrors({});
    setFormError(null);
    save.reset();
  }

  function edit(accountId: string, key: keyof CheckinTexts, value: string) {
    setEdits((current) => ({ ...current, [accountId]: { ...current[accountId], [key]: value } }));
    setErrors((current) => {
      const lineErrors = { ...current[accountId] };
      delete lineErrors[key];
      return { ...current, [accountId]: lineErrors };
    });
    setFormError(null);
    if (save.state.kind !== 'idle') {
      save.reset();
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = readCheckin(lines, edits);
    setErrors(result.errors);
    const errorCount = Object.values(result.errors).reduce((count, item) => count + Object.keys(item).length, 0);
    if (errorCount > 0) {
      setFormError(errorCount === 1 ? 'Une case est à corriger.' : `${errorCount} cases sont à corriger.`);
      // La première case à corriger reçoit le curseur, une fois le message affiché.
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const savedAt = new Date().toISOString();
    const built = buildMonthRecord(month, result.entries, savedAt, record);
    const next =
      personId === null ? built : withPersonDone(built, record, personId, people.map((item) => item.id), savedAt);
    if (Object.keys(next.balances).length === 0) {
      setFormError('Indiquez au moins un solde.');
      return;
    }
    setFormError(null);
    const ok = await save.run(() => actions.saveMonth(next));
    if (ok && gameOn) {
      setCardMonth(month);
    }
  }

  return (
    <div className="stack">
      <PageHead
        title="Bilan du mois"
        intro="Une fois par mois, notez le solde de chaque compte. Les montants connus sont déjà remplis : ne changez que ce qui a bougé."
      />

      <section className="card checkin-month" aria-label="Mois du bilan">
        <MonthSelect
          legend="Mois du bilan"
          value={month}
          onChange={changeMonth}
          fromYear={Math.min(firstYear, today.getFullYear() - 1)}
          toYear={today.getFullYear()}
        />
        <p className="muted">
          {isFuture ? 'Ce mois n’est pas encore commencé : choisissez un mois passé ou le mois en cours.' : recordStatus(record)}
        </p>
        {!isFuture && people.length > 1 && record?.source !== 'import' && (
          <p className="checkin-parts">{partsStatus(record, people)}</p>
        )}
      </section>

      {/* Nouveau bilan pas encore commencé : tout est « inchangé », le résultat n'aurait pas de sens. */}
      {!isFuture && (
        <MonthResult
          breakdown={breakdown}
          started={record !== undefined || Object.keys(edits).length > 0}
          onPickMonth={changeMonth}
        />
      )}

      {!isFuture &&
        (canWrite ? (
          <form ref={formRef} className="card checkin-form" onSubmit={submit} noValidate>
            <h2 className="card-title">Soldes fin {formatMonthLong(month)}</h2>
            {split && personId !== null && (
              <div className="checkin-person">
                <SegmentedControl
                  legend="Partie du bilan"
                  options={people.map((item) => ({ value: item.id, label: item.name }))}
                  value={personId}
                  onChange={changePerson}
                />
                <p className="muted">Chacun met à jour ses comptes et valide sa partie : c’est elle qui rapporte son XP.</p>
              </div>
            )}
            {groups.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h3 className="group-title">{group.title}</h3>
                <ul className="checkin-list">
                  {group.lines.map((line) => (
                    <CheckinRow
                      key={line.account.id}
                      line={line}
                      month={month}
                      texts={textsFor(line, edits)}
                      errors={errors[line.account.id]}
                      onEdit={(key, value) => edit(line.account.id, key, value)}
                    />
                  ))}
                </ul>
              </section>
            ))}
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={save.state.kind === 'saving'}>
                <Icon name="check" size={18} />
                {split && person !== undefined ? `Valider la partie ${ofName(person.name)}` : 'Enregistrer le bilan'}
              </button>
              <SaveStatus state={save.state} savedText={split ? 'Partie validée' : 'Bilan enregistré'} />
              {formError !== null && (
                <p className="field-error" role="alert">
                  <Icon name="alert" size={16} />
                  {formError}
                </p>
              )}
              {save.state.kind === 'saved' && (
                <a className="btn btn-ghost btn-small" href={routeHref('synthese')}>
                  Voir la synthèse
                  <Icon name="arrow" size={16} />
                </a>
              )}
            </div>
          </form>
        ) : (
          <ReadOnlyBalances groups={groups} month={month} record={record} />
        ))}
      {/* Patrimoine en baisse depuis le bilan précédent : quelques mots pour l'expliquer. */}
      {!isFuture && <NoteCard month={month} authorId={personId ?? people[0]?.id ?? null} gameOn={gameOn} />}
      {cardMonth !== null && <MonthCard month={cardMonth} onClose={() => setCardMonth(null)} />}
    </div>
  );
}

// ——— Résultat du mois ———

interface MonthResultProps {
  breakdown: MonthBreakdown;
  started: boolean;
  /** Passe le bilan à un autre mois (le mois sans bilan qui empêche le partage). */
  onPickMonth: (month: MonthKey) => void;
}

function MonthResult({ breakdown, started, onPickMonth }: MonthResultProps) {
  const titleId = useId();
  const { total, since, change, saved, market, missingContributions, staleAccounts } = breakdown;
  // Le mois juste avant n'a pas de bilan quand le bilan précédent est plus ancien.
  const gapMonth = addMonths(breakdown.month, -1);
  if (!started) {
    return (
      <section className="card" aria-labelledby={titleId}>
        <h2 id={titleId} className="card-title">
          Résultat du mois
        </h2>
        <p className="muted result-wait">Le résultat s’affichera dès que vous aurez mis à jour un premier solde.</p>
      </section>
    );
  }
  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Résultat du mois
        </h2>
        <p className="card-sub">Se met à jour pendant la saisie</p>
      </div>
      <dl className="result">
        <div className="result-row result-total">
          <dt>Patrimoine fin {formatMonthLong(breakdown.month)}</dt>
          <dd>{formatEuro(total)}</dd>
        </div>
        {change !== null && (
          <div className="result-row">
            <dt>
              {since === null || since === gapMonth ? 'Variation sur le mois' : `Variation depuis fin ${formatMonthLong(since)}`}
            </dt>
            <dd>{formatSignedEuro(change)}</dd>
          </div>
        )}
        {saved !== null && market !== null && (
          <>
            <div className="result-row result-part">
              <dt>dont argent mis de côté</dt>
              <dd>{formatSignedEuro(saved)}</dd>
            </div>
            <div className="result-row result-part">
              <dt>dont effet des marchés</dt>
              <dd>{formatSignedEuro(market)}</dd>
            </div>
          </>
        )}
      </dl>
      <div className="result-notes">
        {change === null && <p className="muted">Premier bilan : la variation apparaîtra le mois prochain.</p>}
        {breakdown.gapBlocksSplit && (
          <div className="result-note">
            <Icon name="info" size={16} />
            <span className="result-note-body">
              <span>
                Pas de bilan pour {formatMonthLong(gapMonth)} : sans ses versements, l’argent mis de côté et l’effet des
                marchés ne peuvent pas être séparés.
              </span>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => onPickMonth(gapMonth)}>
                Faire le bilan {ofName(formatMonthLong(gapMonth))}
              </button>
            </span>
          </div>
        )}
        {change !== null && missingContributions.length > 0 && (
          <p className="result-note">
            <Icon name="info" size={16} />
            <span>
              Versement non indiqué pour : {missingContributions.map((account) => account.name).join(', ')}. Indiquez-le
              (0 si rien n’a été versé) pour séparer l’argent mis de côté de l’effet des marchés.
            </span>
          </p>
        )}
        {staleAccounts.length > 0 && (
          <p className="result-note">
            <Icon name="info" size={16} />
            <span>
              {staleAccounts.length === 1
                ? `${staleAccounts[0]?.name ?? 'Un compte'} n’a pas de solde ce mois-ci : son dernier solde connu est repris.`
                : `${staleAccounts.length} comptes n’ont pas de solde ce mois-ci : leur dernier solde connu est repris.`}
            </span>
          </p>
        )}
      </div>
      <details className="result-help">
        <summary>Comment c’est calculé ?</summary>
        <p>
          <strong>Argent mis de côté</strong> : la variation de vos comptes et livrets, plus vos versements sur les
          placements. <strong>Effet des marchés</strong> : la variation de vos placements, moins vos versements.
        </p>
        <p>
          Un virement d’un livret vers un PEA ne change donc pas l’argent mis de côté : il passe seulement d’un compte
          à l’autre.
        </p>
      </details>
    </section>
  );
}

// ——— Saisie d'un compte ———

interface CheckinRowProps {
  line: CheckinLine;
  month: MonthKey;
  texts: CheckinTexts;
  errors: Partial<CheckinTexts> | undefined;
  onEdit: (key: keyof CheckinTexts, value: string) => void;
}

function CheckinRow({ line, month, texts, errors, onEdit }: CheckinRowProps) {
  const nameId = useId();
  const { account, previous } = line;
  let balanceHint = 'Premier solde de ce compte.';
  if (previous !== null) {
    const base = `Fin ${formatMonthLong(previous.month)} : ${formatEuro(previous.amount)}`;
    const typed = parseAmountInput(texts.balance);
    if (typed === null) {
      balanceHint = line.invested ? `${base} · valeur du jour à indiquer` : base;
    } else {
      const delta = typed - previous.amount;
      balanceHint = `${base} · ${Math.abs(delta) < 0.005 ? 'inchangé' : formatSignedEuro(delta)}`;
    }
  }
  const contributionHint = [
    account.monthlyContribution === undefined ? undefined : `Prévu : ${formatEuro(account.monthlyContribution)} / mois`,
    'négatif pour un retrait',
  ]
    .filter((part) => part !== undefined)
    .join(' · ');

  return (
    <li className="checkin-item">
      <div className="checkin-row" role="group" aria-labelledby={nameId}>
        <div>
          <p id={nameId} className="checkin-name">
            {account.name}
          </p>
          {account.institution !== undefined && <p className="checkin-meta">{account.institution}</p>}
        </div>
        <div className="checkin-fields">
          <Field label={`Solde fin ${monthName(month)}`} hint={balanceHint} error={errors?.balance}>
            {(control) => (
              <AmountInput control={control} value={texts.balance} onChange={(value) => onEdit('balance', value)} />
            )}
          </Field>
          {line.invested && (
            <Field
              label={`Versé en ${monthName(month)}`}
              hint={contributionHint}
              error={errors?.contribution}
              optional
            >
              {(control) => (
                <AmountInput
                  control={control}
                  value={texts.contribution}
                  onChange={(value) => onEdit('contribution', value)}
                />
              )}
            </Field>
          )}
        </div>
      </div>
      {looksForgotten(line, texts) && (
        <p className="field-warning">
          <Icon name="alert" size={16} />
          <span>
            Solde inchangé malgré un versement : mettez-le à jour, ou videz la case du versement. Sinon, le versement
            passerait pour une perte.
          </span>
        </p>
      )}
    </li>
  );
}

function AmountInput({
  control,
  value,
  onChange,
}: {
  control: FieldControlProps;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="amount-input">
      <input
        {...control}
        className="input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="amount-input-suffix" aria-hidden="true">
        €
      </span>
    </div>
  );
}

// ——— Lecture seule ———

function ReadOnlyBalances({
  groups,
  month,
  record,
}: {
  groups: readonly LineGroup[];
  month: MonthKey;
  record: MonthRecord | undefined;
}) {
  const titleId = useId();
  return (
    <section className="card" aria-labelledby={titleId}>
      <h2 id={titleId} className="card-title">
        Soldes fin {formatMonthLong(month)}
      </h2>
      {record === undefined && <p className="muted">Ce bilan n’a pas encore été fait.</p>}
      {record !== undefined &&
        groups.map((group) => (
          <section key={group.key} aria-label={group.label}>
            <h3 className="group-title">{group.title}</h3>
            <ul className="checkin-list">
              {group.lines.map((line) => {
                const balance = record.balances[line.account.id];
                const contribution = record.contributions?.[line.account.id];
                return (
                  <li key={line.account.id} className="checkin-item checkin-readonly">
                    <span className="checkin-name">{line.account.name}</span>
                    <span>
                      {balance === undefined ? 'non renseigné' : formatEuro(balance)}
                      {contribution !== undefined && (
                        <span className="muted"> · versé {formatSignedEuro(contribution)}</span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
    </section>
  );
}
