import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { PageHead } from '../../components/forms';
import { EmptyState } from '../../components/States';
import { latestMonth } from '../../domain/networth';
import { Dashboard } from './Dashboard';

/** Écran « Synthèse » : le tableau de bord du patrimoine. */
export function SynthesePage() {
  const { household, canWrite } = useApp();

  if (latestMonth(household) === null) {
    return (
      <div className="stack">
        <PageHead title="Synthèse" />
        <EmptyState
          title="Aucun solde pour l’instant"
          actions={
            canWrite ? (
              <a className="btn btn-primary" href={routeHref('reglages')}>
                Ajouter nos comptes
              </a>
            ) : undefined
          }
        >
          Le patrimoine, son évolution et sa répartition apparaîtront ici après l’ajout des comptes et le premier
          bilan mensuel.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHead title="Synthèse" />
      <Dashboard household={household} />
    </div>
  );
}
