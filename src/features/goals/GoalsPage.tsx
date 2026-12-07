// Écran « Objectifs » : vos projets, où ils en sont et où ils en seront à leur date au rythme prévu.
// Tout est recalculé en direct à partir du dernier bilan, du budget et de ce que vous saisissez.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { PageHead } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/States';
import { budgetSummary, budgetLines } from '../../domain/budget';
import { formatEuro, formatShare } from '../../domain/money';
import { monthOf, type MonthKey } from '../../domain/month';
import { goalProjections, goalsOverview, type GoalProjection, type GoalStatus } from '../../domain/projection';
import type { Person } from '../../domain/types';
import { GoalChart } from './GoalChart';
import { GoalForm } from './GoalForm';
import { GoalStatusBadge } from './GoalStatusBadge';
import { catchUpText, fundingText, overviewText, projectionText, rateText, statusCount, targetText } from './goalText';
import './goals.css';

/** Ce qui est ouvert : la modification d'un objectif, ou l'ajout d'un nouvel objectif. */
type Editing = { goal: string } | 'add' | null;

const ADD_BUTTON_ID = 'goal-add';

/** Ordre des pastilles de la vue d'ensemble : ce qui demande de l'attention d'abord. */
const STATUS_ORDER: readonly GoalStatus[] = ['late', 'past', 'on-track', 'reached'];

function titleId(goalId: string): string {
  return `goal-title-${goalId}`;
}

export function GoalsPage() {
  const { data, household, canWrite, today } = useApp();
  const people = useMemo(() => data.settings?.people ?? [], [data.settings]);
  const projections = useMemo(() => goalProjections(data.goals, household, today), [data.goals, household, today]);
  const budgetSavings = useMemo(
    () => budgetSummary(budgetLines(data, monthOf(today)), people).household.savings,
    [data, people, today],
  );
  const [editing, setEditing] = useState<Editing>(null);
  const now = monthOf(today);

  // Formulaire fermé : le clavier va sur l'objectif enregistré, ou sur « Ajouter un objectif ».
  // Un objectif tout juste ajouté n'apparaît qu'une fois la base relue : on attend qu'il soit affiché,
  // en passant par le titre de la page pour ne pas perdre le clavier entre-temps.
  const focusAfterClose = useRef<string | null>(null);
  useEffect(() => {
    const target = focusAfterClose.current;
    if (editing !== null || target === null) {
      return;
    }
    const element = document.getElementById(target);
    if (element === null) {
      document.getElementById('page-title')?.focus();
      return;
    }
    element.focus();
    focusAfterClose.current = null;
  }, [editing, projections]);

  function open(next: Exclude<Editing, null>) {
    focusAfterClose.current = null;
    setEditing(next);
  }

  function close(goalId: string | null) {
    focusAfterClose.current = goalId === null ? ADD_BUTTON_ID : titleId(goalId);
    setEditing(null);
  }

  return (
    <div className="stack">
      <PageHead
        title="Objectifs"
        intro="Vos projets, où ils en sont et où ils en seront à leur date au rythme prévu, recalculés à chaque bilan. Les rendements sont des hypothèses, jamais des promesses."
      />
      {projections.length === 0
        ? editing !== 'add' && (
            <EmptyState title="Aucun objectif pour l’instant">
              {canWrite
                ? 'Ajoutez un projet : épargne de précaution, apport pour un achat, mariage, voyage… Choisissez un montant, une date et les comptes qui y servent : la projection se calcule en direct.'
                : 'Aucun objectif n’a encore été ajouté.'}
            </EmptyState>
          )
        : <OverviewCard projections={projections} budgetSavings={budgetSavings} />}
      {projections.length > 0 && (
        <ul className="goal-list">
          {projections.map((projection) => (
            <li key={projection.goal.id}>
              {editing !== null && editing !== 'add' && editing.goal === projection.goal.id ? (
                <section className="card goal-card" aria-label={`Modifier l’objectif ${projection.goal.name}`}>
                  <GoalForm goal={projection.goal} onDone={close} />
                </section>
              ) : (
                <GoalCard
                  projection={projection}
                  people={people}
                  now={now}
                  onEdit={canWrite ? () => open({ goal: projection.goal.id }) : undefined}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {canWrite &&
        (editing === 'add' ? (
          <section className="card goal-card" aria-label="Nouvel objectif">
            <GoalForm goal={null} onDone={close} />
          </section>
        ) : (
          <div>
            <button id={ADD_BUTTON_ID} type="button" className="btn btn-primary" onClick={() => open('add')}>
              <Icon name="plus" size={18} />
              Ajouter un objectif
            </button>
          </div>
        ))}
    </div>
  );
}

function OverviewCard({ projections, budgetSavings }: { projections: readonly GoalProjection[]; budgetSavings: number }) {
  const overview = goalsOverview(projections);
  const summary = overviewText(overview.plannedMonthly, budgetSavings);
  return (
    <section className="card" aria-labelledby="goals-overview-title">
      <h2 id="goals-overview-title" className="card-title">
        Vue d’ensemble
      </h2>
      <ul className="goal-counts" aria-label="Objectifs par état">
        {STATUS_ORDER.map((status) => {
          const count = overview.counts[status];
          return count === 0 ? null : (
            <li key={status} className={`goal-status status-${status}`}>
              {statusCount(status, count)}
            </li>
          );
        })}
      </ul>
      <p className={summary.over ? 'goal-overview is-over' : 'goal-overview'}>
        {summary.over && <Icon name="alert" size={18} />}
        <span>{summary.text}</span>
      </p>
      {(summary.over || budgetSavings <= 0) && (
        <div className="card-actions">
          <a className="btn btn-secondary btn-small" href={routeHref('budget')}>
            Ouvrir le budget
          </a>
        </div>
      )}
    </section>
  );
}

interface GoalCardProps {
  projection: GoalProjection;
  people: readonly Person[];
  now: MonthKey;
  /** Absent en lecture seule. */
  onEdit?: () => void;
}

function GoalCard({ projection, people, now, onEdit }: GoalCardProps) {
  const { goal } = projection;
  const id = titleId(goal.id);
  const catchUp = catchUpText(projection);
  return (
    <article className="card goal-card" aria-labelledby={id}>
      <div className="goal-head">
        <h2 id={id} tabIndex={-1} className="card-title">
          {goal.name}
        </h2>
        <GoalStatusBadge status={projection.status} />
      </div>
      <p className="goal-target">{targetText(goal, now)}</p>
      <div className="goal-progress">
        <p className="goal-progress-text">
          <strong>{formatEuro(projection.current)}</strong> réunis, soit {formatShare(projection.progress)}
        </p>
        {/* Barre décorative : le texte au-dessus donne déjà l'avancement. */}
        <span className="goal-bar" aria-hidden="true">
          <span className="goal-bar-fill" style={{ width: `${projection.progress * 100}%` }} />
        </span>
      </div>
      <p>{projectionText(projection)}</p>
      {catchUp !== null && <p className="goal-catchup">{catchUp}</p>}
      <dl className="facts goal-figures">
        <div>
          <dt>Versement prévu</dt>
          <dd>{formatEuro(goal.monthly)} par mois</dd>
        </div>
        <div>
          <dt>Rendement supposé</dt>
          <dd>{rateText(goal.annualRate)}</dd>
        </div>
        <div>
          <dt>Argent compté</dt>
          <dd>{fundingText(projection, people)}</dd>
        </div>
      </dl>
      <GoalChart projection={projection} />
      {onEdit !== undefined && (
        <div className="card-actions">
          <button type="button" className="btn btn-secondary btn-small" onClick={onEdit}>
            Modifier<span className="sr-only"> l’objectif {goal.name}</span>
          </button>
        </div>
      )}
    </article>
  );
}
