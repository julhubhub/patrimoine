import { PageHead } from '../components/forms';
import { SynthesePage } from '../features/dashboard/SynthesePage';
import { SettingsPage } from '../features/settings/SettingsPage';
import type { Route } from './routes';

/** L'écran demandé par l'adresse. */
export function PageContent({ route }: { route: Route }) {
  switch (route.page) {
    case 'synthese':
      return <SynthesePage />;
    case 'reglages':
      return <SettingsPage />;
    case 'bilan':
      return <Upcoming title="Bilan du mois" />;
    case 'budget':
      return <Upcoming title="Budget" />;
    case 'objectifs':
      return <Upcoming title="Objectifs" />;
    case 'conseils':
      return <Upcoming title="Conseils" />;
  }
}

function Upcoming({ title }: { title: string }) {
  return (
    <div className="stack">
      <PageHead title={title} />
      <section className="card state">
        <h2>Bientôt ici</h2>
        <p>Cet écran arrive dans une prochaine étape.</p>
      </section>
    </div>
  );
}
