import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { PageHead } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/States';
import { defaultCheckinMonth } from '../../domain/checkin';
import { formatMonthLong } from '../../domain/month';
import { latestMonth } from '../../domain/networth';
import { Dashboard } from './Dashboard';

/** Écran « Synthèse » : le tableau de bord du patrimoine. */
export function SynthesePage() {
  const { data, household, canWrite, today } = useApp();
  const hasAccounts = data.accounts.length > 0;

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
  const checkinDone = data.months.some((record) => record.month === due);

  return (
    <div className="stack">
      <PageHead title="Synthèse" />
      {canWrite && !checkinDone && (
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
      <Dashboard household={household} />
    </div>
  );
}
