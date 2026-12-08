import { useMemo } from 'react';
import { useApp } from '../../app/AppContext';
import { useGameOn } from '../../app/gameSetting';
import { routeHref } from '../../app/routes';
import { PageHead } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/States';
import { adviceReport } from '../../domain/advice';
import { defaultCheckinMonth } from '../../domain/checkin';
import { formatMonthLong } from '../../domain/month';
import { latestMonth, missingMonths } from '../../domain/networth';
import { joinNames, ofName } from '../../domain/text';
import { adviceCard } from '../advice/adviceText';
import { HqPanel } from '../hq/HqPanel';
import { Dashboard } from './Dashboard';

/** Écran « Synthèse » : le tableau de bord du patrimoine, avec le QG du jeu en tête quand le jeu est actif. */
export function SynthesePage() {
  const { data, household, canWrite, today } = useApp();
  const gameOn = useGameOn();
  const hasAccounts = data.accounts.length > 0;
  // Les conseils « à faire » sont rappelés ici, pour ne pas dépendre d'une visite de l'onglet Conseils.
  const urgentTitles = useMemo(() => {
    const people = data.settings?.people ?? [];
    return adviceReport(data, today)
      .findings.filter((finding) => finding.tone === 'act')
      .map((finding) => adviceCard(finding, people).title);
  }, [data, today]);

  if (latestMonth(household) === null) {
    let action = null;
    if (canWrite) {
      action = hasAccounts ? (
        <a className="btn btn-primary" href={routeHref('bilan')}>
          Faire le premier bilan
        </a>
      ) : (
        <a className="btn btn-primary" href={routeHref('reglages')}>
          Ajouter nos comptes
        </a>
      );
    }
    return (
      <div className="stack">
        <PageHead title="Synthèse" />
        <EmptyState title="Aucun solde pour l’instant" actions={action ?? undefined}>
          {hasAccounts
            ? 'Vos comptes sont prêts. Le patrimoine, son évolution et sa répartition apparaîtront ici après le premier bilan mensuel.'
            : 'Le patrimoine, son évolution et sa répartition apparaîtront ici après l’ajout des comptes et le premier bilan mensuel.'}
        </EmptyState>
      </div>
    );
  }

  const due = defaultCheckinMonth(today);
  const lastMonth = latestMonth(household);
  const missing = lastMonth === null ? [] : missingMonths(household, lastMonth);
  const latestMissing = missing.at(-1);
  const checkinDone = data.months.some((record) => record.month === due);

  return (
    <div className="stack">
      <PageHead title={gameOn ? 'Notre QG' : 'Synthèse'} />
      {gameOn && <HqPanel />}
      {/* Avec le jeu, le grand bouton du QG rappelle déjà le bilan à faire. */}
      {canWrite && !checkinDone && !gameOn && (
        <section className="card reminder" aria-label="Bilan à faire">
          <Icon name="bilan" size={22} />
          <p className="reminder-text">
            <strong>Bilan de fin {formatMonthLong(due)} à faire.</strong>{' '}
            <span className="muted">Deux minutes : les derniers soldes connus sont déjà remplis.</span>
          </p>
          <a className="btn btn-primary btn-small" href={routeHref('bilan')}>
            Faire le bilan
          </a>
        </section>
      )}
      {missing.length > 0 && latestMissing !== undefined && (
        <section className="card reminder" aria-label="Mois sans bilan">
          <Icon name="info" size={22} />
          <p className="reminder-text">
            <strong>Pas de bilan pour {joinNames(missing.map(formatMonthLong))}.</strong>{' '}
            <span className="muted">
              {missing.length === 1 ? 'Ses soldes reprennent' : 'Leurs soldes reprennent'} ceux du mois d’avant, et
              les variations sont comptées depuis le dernier bilan.
            </span>
          </p>
          {canWrite && (
            <a className="btn btn-secondary btn-small" href={routeHref('bilan', latestMissing)}>
              Faire le bilan {ofName(formatMonthLong(latestMissing))}
            </a>
          )}
        </section>
      )}
      {urgentTitles.length > 0 && (
        <section className="card reminder" aria-label="Conseils à faire">
          <Icon name="conseils" size={22} />
          <p className="reminder-text">
            <strong>{urgentTitles.length === 1 ? '1 conseil à faire' : `${urgentTitles.length} conseils à faire`} :</strong>{' '}
            <span className="muted">{urgentTitles.join(' ; ')}.</span>
          </p>
          <a className="btn btn-secondary btn-small" href={routeHref('conseils')}>
            Voir les conseils
          </a>
        </section>
      )}
      {gameOn && <h2 className="hq-detail-title">Le détail du patrimoine</h2>}
      <Dashboard household={household} />
    </div>
  );
}
