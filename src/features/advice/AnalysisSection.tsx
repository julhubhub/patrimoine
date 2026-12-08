// L'avis de Claude, en haut de l'écran Conseils : un avis rédigé à partir du dernier bilan,
// demandé d'un clic et enregistré sous le mois du bilan, pour le relire et suivre les avis mois après mois.
// Tout ce que Claude écrit est du texte non fiable : affiché par React uniquement, après vérification (analysis.ts).
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { hasErrorCode } from '../../data/claudeRuntime';
import { routeHref } from '../../app/routes';
import { SaveStatus, useSaveAction } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { parseAnalysisResult } from '../../domain/analysis';
import { buildAnalysisRequest, type WrittenFinding } from '../../domain/analysisPrompt';
import { personName } from '../../domain/household';
import { maskAmountsInText as mask } from '../../domain/money';
import { formatMonthLong, type MonthKey } from '../../domain/month';
import {
  ACTION_RESPONSE_LABELS,
  ACTION_RESPONSES,
  CERTAINTY_LABELS,
  VERDICT_LABELS,
  type ActionResponse,
  type AnalysisRecord,
} from '../../domain/types';
import { TONE_LABELS } from './adviceText';
import { analysisFailure, askedOnText, UNREADABLE, withResponse, type AnalysisFailure } from './analysisText';
import { TONE_ICONS } from './tones';

/** Nombre d'avis précédents affichés sous l'avis du mois. */
const HISTORY_SIZE = 6;

const RESULT_TITLE_ID = 'analysis-result-title';

type Status = { kind: 'idle' } | { kind: 'asking' } | { kind: 'failed'; failure: AnalysisFailure };

interface AnalysisSectionProps {
  /** Mois du dernier bilan, null s'il n'y en a pas encore. */
  month: MonthKey | null;
  /** Les conseils calculés, tels qu'affichés : Claude les reçoit pour les compléter. */
  findings: readonly WrittenFinding[];
}

export function AnalysisSection({ month, findings }: AnalysisSectionProps) {
  const { data, today, sample, canWrite, isDemo, actions, amountsHidden } = useApp();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  // Avis reçu pendant cette visite : affiché tout de suite, même si l'enregistrement échoue.
  const [fresh, setFresh] = useState<AnalysisRecord | null>(null);
  const [blocked, setBlocked] = useState(false);
  const save = useSaveAction();
  const responseSave = useSaveAction();
  const controller = useRef<AbortController | null>(null);
  const focusResult = useRef(false);

  // En quittant l'écran, une demande en cours est arrêtée.
  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    if (focusResult.current && fresh !== null) {
      focusResult.current = false;
      document.getElementById(RESULT_TITLE_ID)?.focus();
    }
  }, [fresh]);

  const saved = data.analyses;
  const shown = fresh ?? saved.find((record) => record.month === month) ?? saved.at(-1) ?? null;
  const history = saved
    .filter((record) => record.month !== shown?.month)
    .slice(-HISTORY_SIZE)
    .reverse();
  const replaces = shown !== null && shown.month === month;

  async function respond(record: AnalysisRecord, index: number, response: ActionResponse | null) {
    const updated = withResponse(record, index, response);
    setFresh((current) => (current !== null && current.month === record.month ? updated : current));
    await responseSave.run(() => actions.saveAnalysis(updated));
  }

  async function ask() {
    const request = buildAnalysisRequest(data, today, findings);
    // Montants masqués : les constats contiendraient « ••• € » au lieu des chiffres, on n'envoie rien.
    if (request === null || sample === null || amountsHidden) {
      return;
    }
    const current = new AbortController();
    controller.current = current;
    setStatus({ kind: 'asking' });
    save.reset();
    try {
      const value = await sample.json(request.prompt, { modelTier: 'default', signal: current.signal });
      const result = parseAnalysisResult(value, request.accountIds);
      if (result === null) {
        throw { code: UNREADABLE, message: 'Réponse sans résumé lisible.' };
      }
      const record: AnalysisRecord = { month: request.month, createdAt: new Date().toISOString(), result };
      focusResult.current = true;
      setFresh(record);
      setStatus({ kind: 'idle' });
      await save.run(() => actions.saveAnalysis(record));
    } catch (error) {
      const failure = analysisFailure(error);
      if (failure === null) {
        setStatus({ kind: 'idle' });
        return;
      }
      if (!hasErrorCode(error)) {
        console.error('Avis de Claude : erreur inattendue.', error);
      }
      setStatus({ kind: 'failed', failure });
      setBlocked(failure.permanent);
    } finally {
      if (controller.current === current) {
        controller.current = null;
      }
    }
  }

  return (
    <section className="card analysis" aria-labelledby="analysis-title">
      <div className="analysis-head">
        <h2 id="analysis-title" className="card-title">
          <Icon name="sparkle" size={20} />
          L’avis de Claude
        </h2>
        {shown !== null && <p className="card-sub">{shownCaption(shown)}</p>}
      </div>

      {shown === null ? (
        <p className="muted">
          Un avis rédigé par Claude à partir de votre dernier bilan, de votre budget, de vos objectifs et des conseils
          ci-dessous : priorités du mois, avis sur chaque placement et ce qui a avancé depuis le mois précédent.
        </p>
      ) : (
        <AnalysisView
          record={shown}
          onRespond={canWrite ? (index, response) => void respond(shown, index, response) : undefined}
        />
      )}
      <SaveStatus state={responseSave.state} savedText="Réponse enregistrée : Claude en tiendra compte au prochain avis." />
      {shown !== null && month !== null && shown.month < month && (
        <p className="analysis-note">
          Votre dernier bilan (fin {formatMonthLong(month)}) est plus récent que cet avis.
        </p>
      )}

      <AskArea
        month={month}
        isDemo={isDemo}
        canWrite={canWrite}
        available={sample !== null}
        blocked={blocked}
        amountsHidden={amountsHidden}
        replaces={replaces}
        status={status}
        onAsk={() => void ask()}
        onStop={() => controller.current?.abort()}
      />
      {status.kind === 'failed' && (
        <p className="field-error" role="alert">
          <Icon name="alert" size={16} />
          {status.failure.message}
        </p>
      )}
      <SaveStatus state={save.state} savedText="Avis enregistré : vous le retrouverez ici." />

      {history.length > 0 && (
        <details className="analysis-history">
          <summary>Avis précédents ({history.length})</summary>
          <ul>
            {history.map((record) => (
              <li key={record.month}>
                <h3 className="analysis-history-title">Fin {formatMonthLong(record.month)}</h3>
                <p>{mask(record.result.summary)}</p>
                {record.result.actions.length > 0 && (
                  <p className="muted">
                    Priorités :{' '}
                    {mask(
                      record.result.actions
                        .map((action, index) => {
                          const response = record.responses?.[index] ?? null;
                          return response === null ? action.title : `${action.title} (${ACTION_RESPONSE_LABELS[response].toLowerCase()})`;
                        })
                        .join(' · '),
                    )}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function shownCaption(record: AnalysisRecord): string {
  const asked = askedOnText(record.createdAt);
  return `Bilan de fin ${formatMonthLong(record.month)}${asked === null ? '' : `, avis demandé ${asked}`}`;
}

interface AskAreaProps {
  month: MonthKey | null;
  isDemo: boolean;
  canWrite: boolean;
  available: boolean;
  /** Claude a été refusé pour de bon dans cette page : le message d'erreur suffit. */
  blocked: boolean;
  /** Montants masqués : la demande attend qu'on les réaffiche. */
  amountsHidden: boolean;
  replaces: boolean;
  status: Status;
  onAsk: () => void;
  onStop: () => void;
}

/** Le bouton, ou la raison pour laquelle il n'est pas là. */
function AskArea({
  month,
  isDemo,
  canWrite,
  available,
  blocked,
  amountsHidden,
  replaces,
  status,
  onAsk,
  onStop,
}: AskAreaProps) {
  if (isDemo) {
    return (
      <p className="analysis-note">
        Démonstration : l’avis affiché est un exemple écrit à l’avance. Dans votre page, un bouton le fait rédiger par
        Claude à partir de vos chiffres.
      </p>
    );
  }
  if (month === null) {
    return (
      <div className="analysis-ask">
        <p className="muted">Faites d’abord un bilan du mois : Claude part de vos soldes.</p>
        <a className="btn btn-secondary btn-small" href={routeHref('bilan')}>
          Faire le bilan
        </a>
      </div>
    );
  }
  if (!canWrite) {
    return <p className="analysis-note">En lecture seule, vous pouvez relire les avis, mais pas en demander un nouveau.</p>;
  }
  if (blocked) {
    return null;
  }
  if (!available) {
    return (
      <p className="analysis-note">
        L’avis de Claude n’est disponible que dans la page ouverte sur claude.ai, avec un compte Claude connecté.
      </p>
    );
  }
  if (amountsHidden) {
    return (
      <p className="analysis-note">
        Affichez les montants (bouton en forme d’œil, en haut) pour demander l’avis de Claude : il a besoin des vrais
        chiffres.
      </p>
    );
  }
  if (status.kind === 'asking') {
    return (
      <div className="analysis-ask">
        <p className="analysis-waiting" role="status">
          <span className="spinner" aria-hidden="true" />
          Claude lit vos chiffres et rédige son avis : souvent 30 secondes à 1 minute.
        </p>
        <button type="button" className="btn btn-secondary btn-small" onClick={onStop}>
          Arrêter
        </button>
      </div>
    );
  }
  return (
    <div className="analysis-ask">
      <button type="button" className="btn btn-primary" onClick={onAsk}>
        <Icon name="sparkle" size={18} />
        {replaces ? 'Demander un nouvel avis' : 'Demander l’avis de Claude'}
      </button>
      <p className="muted analysis-hint">
        Claude reçoit les chiffres du bilan de fin {formatMonthLong(month)}, le budget, les objectifs et les conseils
        ci-dessous (prénoms et âges, sans nom de banque), et utilise le compte Claude de la personne qui clique.
        {replaces && ' Le nouvel avis remplacera celui de ce mois.'}
      </p>
    </div>
  );
}

interface AnalysisViewProps {
  record: AnalysisRecord;
  /** Absent en lecture seule : les réponses sont seulement affichées. */
  onRespond?: (index: number, response: ActionResponse | null) => void;
}

function AnalysisView({ record, onRespond }: AnalysisViewProps) {
  const { data } = useApp();
  const { conviction, summary, points, verdicts, actions } = record.result;
  const verdictRows = verdicts.flatMap((item) => {
    const account = data.accounts.find((candidate) => candidate.id === item.accountId);
    return account === undefined ? [] : [{ ...item, name: `${account.name} (${personName(data, account.ownerId)})` }];
  });
  return (
    <div className="analysis-body">
      <h3 id={RESULT_TITLE_ID} className="sr-only" tabIndex={-1}>
        Avis sur le bilan de fin {formatMonthLong(record.month)}
      </h3>
      {conviction !== undefined && (
        <div className="analysis-conviction">
          <p className="analysis-conviction-label">Sa conviction</p>
          <p>{mask(conviction)}</p>
        </div>
      )}
      <p className="analysis-summary">{mask(summary)}</p>
      {actions.length > 0 && (
        <div>
          <h4 className="analysis-subtitle">Priorités</h4>
          <ol className="analysis-actions">
            {actions.map((action, index) => (
              <li key={action.title}>
                <p>
                  <strong>{mask(action.title)}</strong>
                  {action.certainty !== undefined && (
                    <>
                      {' '}
                      <span className={`analysis-certainty certainty-${action.certainty}`}>
                        {CERTAINTY_LABELS[action.certainty]}
                      </span>
                    </>
                  )}
                </p>
                {action.detail !== '' && <p>{mask(action.detail)}</p>}
                {action.caveat !== undefined && (
                  <p className="analysis-caveat">
                    <span className="analysis-caveat-label">Le risque :</span> {mask(action.caveat)}
                  </p>
                )}
                <ActionResponseControl
                  title={action.title}
                  value={record.responses?.[index] ?? null}
                  onChange={onRespond === undefined ? undefined : (response) => onRespond(index, response)}
                />
              </li>
            ))}
          </ol>
        </div>
      )}
      {points.length > 0 && (
        <details className="analysis-details">
          <summary>Constats de Claude ({points.length})</summary>
          <ul className="analysis-points">
            {points.map((point) => (
              <li key={point.title}>
                <p className={`advice-tone tone-${point.tone}`}>
                  <Icon name={TONE_ICONS[point.tone]} size={16} />
                  {TONE_LABELS[point.tone]}
                </p>
                <p>
                  <strong>{mask(point.title)}</strong>
                  {point.detail !== '' && <span> {mask(point.detail)}</span>}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
      {verdictRows.length > 0 && (
        <details className="analysis-details">
          <summary>Avis par placement ({verdictRows.length})</summary>
          <ul className="analysis-verdicts">
            {verdictRows.map((row) => (
              <li key={row.accountId}>
                <p>
                  <strong>{row.name}</strong> <span className="analysis-verdict">{VERDICT_LABELS[row.verdict]}</span>
                </p>
                {row.reason !== '' && <p className="muted">{mask(row.reason)}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="analysis-disclaimer">
        Avis franc rédigé par Claude à partir de vos chiffres et de votre profil : ce n’est pas un conseil financier
        réglementé, et Claude peut se tromper. Il n’a pas accès aux marchés en direct : vérifiez avant d’agir, la
        décision vous revient.
      </p>
    </div>
  );
}

interface ActionResponseControlProps {
  title: string;
  value: ActionResponse | null;
  /** Absent en lecture seule. */
  onChange?: (response: ActionResponse | null) => void;
}

/** « Fait », « Plus tard » ou « Pas pour nous » : un second clic sur la réponse choisie l'annule. */
function ActionResponseControl({ title, value, onChange }: ActionResponseControlProps) {
  if (onChange === undefined) {
    return value === null ? null : <p className="analysis-response-read">Votre réponse : {ACTION_RESPONSE_LABELS[value]}</p>;
  }
  return (
    <div className="analysis-responses" role="group" aria-label={`Votre réponse à « ${title} »`}>
      {ACTION_RESPONSES.map((response) => (
        <button
          key={response}
          type="button"
          className="analysis-response"
          aria-pressed={value === response}
          onClick={() => onChange(value === response ? null : response)}
        >
          {value === response && <Icon name="check" size={14} />}
          {ACTION_RESPONSE_LABELS[response]}
        </button>
      ))}
    </div>
  );
}
