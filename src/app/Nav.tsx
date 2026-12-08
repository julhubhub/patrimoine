import { Icon, type IconName } from '../components/Icon';
import { useGameOn } from './gameSetting';
import { routeHref, type Page } from './routes';

const TABS: readonly { page: Page; label: string }[] = [
  { page: 'synthese', label: 'Synthèse' },
  { page: 'patrimoine', label: 'Patrimoine' },
  { page: 'bilan', label: 'Bilan' },
  { page: 'budget', label: 'Budget' },
  { page: 'objectifs', label: 'Objectifs' },
  { page: 'conseils', label: 'Conseils' },
];

/** Les onglets : sous la barre du haut sur ordinateur, en bas de l'écran sur téléphone. */
export function Nav({ current }: { current: Page }) {
  const gameOn = useGameOn();
  // Avec le jeu, la page d'accueil devient le QG : le détail du patrimoine passe dans son propre onglet, et
  // l'Aventure se rejoint depuis le QG. Mode sobre : la Synthèse garde le détail, sans onglet du jeu.
  const tabs = TABS.filter((tab) => gameOn || tab.page !== 'patrimoine').map((tab) =>
    gameOn && tab.page === 'synthese' ? { ...tab, label: 'QG' } : tab,
  );
  const iconOf = (page: Page): IconName => (gameOn && page === 'synthese' ? 'qg' : page);
  // L'Aventure s'ouvre depuis le QG : l'onglet du QG reste allumé.
  const active = gameOn && current === 'aventure' ? 'synthese' : current;
  return (
    <nav className="nav" aria-label="Sections">
      <div className="wrap">
        <ul>
          {tabs.map((tab) => (
            <li key={tab.page}>
              <a href={routeHref(tab.page)} aria-current={tab.page === active ? 'page' : undefined}>
                <Icon name={iconOf(tab.page)} />
                <span>{tab.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
