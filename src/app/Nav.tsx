import { Icon } from '../components/Icon';
import { useGameOn } from './gameSetting';
import { routeHref, type Page } from './routes';

const TABS: readonly { page: Page; label: string }[] = [
  { page: 'synthese', label: 'Synthèse' },
  { page: 'bilan', label: 'Bilan' },
  { page: 'budget', label: 'Budget' },
  { page: 'objectifs', label: 'Objectifs' },
  { page: 'conseils', label: 'Conseils' },
  { page: 'aventure', label: 'Aventure' },
];

/** Les onglets : sous la barre du haut sur ordinateur, en bas de l'écran sur téléphone. */
export function Nav({ current }: { current: Page }) {
  // Mode sobre : l'onglet du jeu disparaît (l'écran reste joignable depuis les Réglages).
  const gameOn = useGameOn();
  // Avec le jeu, la page d'accueil devient le QG.
  const tabs = TABS.filter((tab) => gameOn || tab.page !== 'aventure').map((tab) =>
    gameOn && tab.page === 'synthese' ? { ...tab, label: 'QG' } : tab,
  );
  return (
    <nav className="nav" aria-label="Sections">
      <div className="wrap">
        <ul>
          {tabs.map((tab) => (
            <li key={tab.page}>
              <a href={routeHref(tab.page)} aria-current={tab.page === current ? 'page' : undefined}>
                <Icon name={tab.page} />
                <span>{tab.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
