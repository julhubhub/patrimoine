import { Icon } from '../components/Icon';
import { routeHref, type Page } from './routes';

const TABS: readonly { page: Page; label: string }[] = [
  { page: 'synthese', label: 'Synthèse' },
  { page: 'bilan', label: 'Bilan' },
  { page: 'budget', label: 'Budget' },
  { page: 'objectifs', label: 'Objectifs' },
  { page: 'conseils', label: 'Conseils' },
];

/** Les onglets : sous la barre du haut sur ordinateur, en bas de l'écran sur téléphone. */
export function Nav({ current }: { current: Page }) {
  return (
    <nav className="nav" aria-label="Sections">
      <div className="wrap">
        <ul>
          {TABS.map((tab) => (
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
