import { AdventurePage } from '../features/adventure/AdventurePage';
import { AdvicePage } from '../features/advice/AdvicePage';
import { BudgetPage } from '../features/budget/BudgetPage';
import { CheckinPage } from '../features/checkin/CheckinPage';
import { PatrimoinePage, SynthesePage } from '../features/dashboard/SynthesePage';
import { GoalsPage } from '../features/goals/GoalsPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import type { Route } from './routes';

/** L'écran demandé par l'adresse. */
export function PageContent({ route }: { route: Route }) {
  switch (route.page) {
    case 'synthese':
      return <SynthesePage />;
    case 'patrimoine':
      return <PatrimoinePage />;
    case 'reglages':
      return <SettingsPage />;
    case 'bilan':
      return <CheckinPage initialMonth={route.param} initialPerson={route.sub ?? null} />;
    case 'budget':
      return <BudgetPage />;
    case 'objectifs':
      return <GoalsPage />;
    case 'conseils':
      return <AdvicePage />;
    case 'aventure':
      return <AdventurePage />;
  }
}
