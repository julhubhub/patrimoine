// Le Cap de l'année d'une personne : sa visée réaliste, mois par mois, et depuis quand elle est en avance.
// Décision : docs/DECISIONS.md (« Le Cap de l'année remplace le fantôme »).
import { useId, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { Field, SaveStatus, useSaveAction } from '../../components/forms';
import { formatEuro, formatSignedEuro, parseAmountInput } from '../../domain/money';
import { formatMonthName } from '../../domain/month';
import { CAP_XP, capCounts, sumCaps, withYearCap, yearCapOf, type YearCap } from '../../domain/yearCap';
import type { Person } from '../../domain/types';
import { capBonusText, capSourceText, capStatus, householdCapText } from './capText';

/** Plus haut cap accepté à la saisie. */
const MAX_CAP = 10_000_000;

export function CapCard({
  person,
  position,
  year,
  plans,
  people,
}: {
  person: Person;
  position: number;
  year: number;
  /** Épargne prévue par mois de chaque personne. */
  plans: ReadonlyMap<string, number>;
  people: readonly Person[];
}) {
  const { data, canWrite } = useApp();
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  const plan = plans.get(person.id) ?? 0;
  const cap = yearCapOf(data, person.id, year, plan);
  const status = capStatus(cap);
  const counts = capCounts(data.settings?.gameStart, year);
  const household =
    people.length > 1 ? sumCaps(people.map((item) => yearCapOf(data, item.id, year, plans.get(item.id) ?? 0))) : null;
  const ratio = cap.goal > 0 ? Math.min(1, Math.max(0, cap.saved / cap.goal)) : 0;
  const expectedRatio = cap.goal > 0 ? Math.min(1, cap.expected / cap.goal) : 0;

  return (
    <section className={`card hq-cap ${position === 0 ? 'is-one' : 'is-two'}`} aria-labelledby={titleId}>
      <p className="hq-kicker">Cap {year} · votre visée de l’année</p>
      <h2 id={titleId} className="hq-title">
        {cap.goal > 0 ? `Mettre ${formatEuro(cap.goal)} de côté en ${year}` : 'Fixez votre cap de l’année'}
      </h2>
      <p className="muted hq-cap-source">{capSourceText(cap, plan)}</p>

      {cap.goal > 0 && (
        <>
          <div
            className="hq-cap-track"
            role="progressbar"
            aria-label={`Épargne de ${person.name} en ${year}, sur le cap`}
            aria-valuemin={0}
            aria-valuemax={Math.round(cap.goal)}
            aria-valuenow={Math.round(Math.max(0, cap.saved))}
            aria-valuetext={`${formatEuro(cap.saved)} sur ${formatEuro(cap.goal)}`}
          >
            <span className="hq-cap-real" style={{ width: `${(ratio * 100).toFixed(1)}%` }} />
            {cap.through !== null && (
              <span className="hq-cap-should" style={{ left: `${(expectedRatio * 100).toFixed(1)}%` }} />
            )}
          </div>
          {cap.through !== null && (
            <p className="hq-cap-row">
              <span>{formatEuro(cap.saved)} mis de côté</span>
              <span className="muted">fin {formatMonthName(cap.through)}</span>
            </p>
          )}
        </>
      )}
      <p className={`hq-cap-status is-${status.tone}`}>{status.text}</p>
      {cap.points.length > 0 && cap.goal > 0 && <CapChart cap={cap} />}
      {cap.unknown > 0 && (
        <p className="muted hq-footnote">
          {cap.unknown} bilan{cap.unknown > 1 ? 's' : ''} sans épargne connue (un versement manque) : compté
          {cap.unknown > 1 ? 's' : ''} pour 0.
        </p>
      )}
      {household !== null && household.goal > 0 && (
        <p className="hq-cap-household">
          <span aria-hidden="true">🏠</span> Le foyer : {householdCapText(household)}
        </p>
      )}
      <p className="muted hq-footnote">
        Seul l’argent mis de côté compte : la bourse ne vous fait ni avancer ni reculer. {capBonusText(counts, year, CAP_XP)}
      </p>
      {canWrite &&
        (editing ? (
          <CapEditor cap={cap} person={person} onClose={() => setEditing(false)} />
        ) : (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(true)}>
            Ajuster le cap
          </button>
        ))}
    </section>
  );
}

/** La petite courbe : l'épargne cumulée (trait plein) face au rythme prévu (pointillés), puis le tableau. */
function CapChart({ cap }: { cap: YearCap }) {
  const top = Math.max(cap.goal, ...cap.points.map((point) => point.saved), 1);
  const x = (monthNumber: number) => (monthNumber / 12) * 300;
  const y = (value: number) => 76 - (Math.max(0, value) / top) * 70;
  const line = [`0 76`, ...cap.points.map((point) => `${x(Number(point.month.slice(5))).toFixed(1)} ${y(point.saved).toFixed(1)}`)];
  const last = cap.points.at(-1);
  return (
    <figure className="hq-cap-chart">
      <svg viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true">
        <path className="hq-cap-plan" d={`M0 76 L300 ${y(cap.goal).toFixed(1)}`} />
        <path className="hq-cap-line" d={`M${line.join(' L')}`} />
        {last !== undefined && (
          <circle className="hq-cap-dot" cx={x(Number(last.month.slice(5)))} cy={y(last.saved)} r="4" />
        )}
      </svg>
      <figcaption className="hq-cap-legend">
        <span className="hq-cap-key is-real">votre effort</span>
        <span className="hq-cap-key is-plan">le rythme prévu</span>
      </figcaption>
      <details className="hq-cap-details">
        <summary>Voir mois par mois</summary>
        <table className="hq-cap-table">
          <caption className="sr-only">Épargne cumulée depuis janvier et rythme prévu, à chaque bilan</caption>
          <thead>
            <tr>
              <th scope="col">Fin de</th>
              <th scope="col">Mis de côté</th>
              <th scope="col">Prévu</th>
              <th scope="col">Écart</th>
            </tr>
          </thead>
          <tbody>
            {cap.points.map((point) => (
              <tr key={point.month}>
                <th scope="row">{formatMonthName(point.month)}</th>
                <td>{formatEuro(point.saved)}</td>
                <td>{formatEuro(point.expected)}</td>
                <td>{formatSignedEuro(point.saved - point.expected)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function CapEditor({ cap, person, onClose }: { cap: YearCap; person: Person; onClose: () => void }) {
  const { data, actions } = useApp();
  const save = useSaveAction();
  const [text, setText] = useState(cap.goal > 0 ? String(Math.round(cap.goal)) : '');
  const [error, setError] = useState<string | undefined>(undefined);

  async function store(amount: number | null) {
    const settings = data.settings;
    if (settings !== null && (await save.run(() => actions.saveSettings(withYearCap(settings, cap.year, person.id, amount))))) {
      onClose();
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const amount = parseAmountInput(text);
    if (amount === null || amount < 0 || amount > MAX_CAP) {
      setError('Indiquez un montant en euros, par exemple 9 600.');
      return;
    }
    setError(undefined);
    void store(amount);
  }

  return (
    <form className="hq-cap-form" onSubmit={submit} noValidate>
      <Field label={`Cap ${cap.year} de ${person.name}`} error={error} hint="En euros, pour toute l’année.">
        {(control) => (
          <input
            {...control}
            className="input input-narrow"
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        )}
      </Field>
      <div className="hq-cap-form-actions">
        <button type="submit" className="btn btn-primary btn-small" disabled={save.state.kind === 'saving'}>
          Enregistrer
        </button>
        {cap.custom && (
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={save.state.kind === 'saving'}
            onClick={() => void store(null)}
          >
            Revenir à l’épargne prévue × 12
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-small" onClick={onClose}>
          Annuler
        </button>
      </div>
      <SaveStatus state={save.state} />
    </form>
  );
}
