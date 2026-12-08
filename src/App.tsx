import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppContext, type AppContextValue } from './app/AppContext';
import { Nav } from './app/Nav';
import { Notices } from './app/Notices';
import { PageContent } from './app/PageContent';
import { loadAmountsHidden, saveAmountsHidden } from './app/privacy';
import { routeHref, useRoute } from './app/routes';
import { Icon } from './components/Icon';
import { ErrorState, LoadingState } from './components/States';
import { createActions } from './data/actions';
import { getClaudeRuntime, type ClaudeSample } from './data/claudeRuntime';
import { decodeAppData } from './data/codec';
import { createAppStore } from './data/source';
import { toHousehold } from './domain/household';
import { setAmountsHidden } from './domain/money';
import { Welcome } from './features/onboarding/Welcome';
import type { Appearance } from './theme/appearance';
import { AppearanceMenu } from './theme/AppearanceMenu';
import './app/app.css';

// Une seule source de données pour toute la visite : base de la page Claude, ou démonstration.
const store = createAppStore();
const actions = createActions(store);

export function App({ initialAppearance }: { initialAppearance: Appearance }) {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const route = useRoute();
  const [today] = useState(() => new Date());
  const sample = useSample();
  const [amountsHidden, toggleAmounts] = useAmountsHidden();

  const decoded = useMemo(() => (state.status === 'ready' ? decodeAppData(state.raw) : null), [state]);
  const context = useMemo<AppContextValue | null>(() => {
    if (state.status !== 'ready' || decoded === null) {
      return null;
    }
    return {
      data: decoded.data,
      household: toHousehold(decoded.data),
      raw: state.raw,
      actions,
      canWrite: state.access !== 'read',
      isDemo: store.kind === 'demo',
      sample,
      today,
      amountsHidden,
      viewerId: state.viewerId ?? null,
    };
  }, [state, decoded, sample, today, amountsHidden]);

  const isSetUp = context !== null && context.data.settings !== null;
  // L'écran affiché : rien pendant le chargement, l'accueil tant que le foyer n'existe pas, sinon l'écran demandé.
  useFocusOnNavigation(context === null ? null : isSetUp ? route.page : 'bienvenue');

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <a className="brand" href={routeHref('synthese')}>
            Notre patrimoine
          </a>
          <div className="topbar-actions">
            {store.kind === 'demo' && (
              <span className="pill">
                Démo<span className="pill-detail"> · données fictives</span>
              </span>
            )}
            <button
              type="button"
              className="icon-button"
              aria-pressed={amountsHidden}
              title={amountsHidden ? 'Afficher les montants' : 'Masquer les montants'}
              onClick={toggleAmounts}
            >
              <Icon name={amountsHidden ? 'eyeOff' : 'eye'} />
              <span className="sr-only">Masquer les montants</span>
            </button>
            {isSetUp && (
              <a
                className="icon-button"
                href={routeHref('reglages')}
                aria-current={route.page === 'reglages' ? 'page' : undefined}
              >
                <Icon name="reglages" />
                <span className="sr-only">Réglages</span>
              </a>
            )}
            <AppearanceMenu initial={initialAppearance} />
          </div>
        </div>
      </header>
      {isSetUp && <Nav current={route.page} />}
      <main
        className={`page${isSetUp ? ' has-nav' : ''}${amountsHidden ? ' amounts-hidden' : ''}`}
        aria-busy={state.status === 'loading'}
      >
        <div className="wrap">
          {state.status === 'loading' && <LoadingState />}
          {state.status === 'error' && (
            <ErrorState message={state.message} onRetry={state.canRetry ? () => store.retry() : undefined} />
          )}
          {context !== null && decoded !== null && state.status === 'ready' && (
            <AppContext.Provider value={context}>
              <Notices outdated={state.outdated} ignored={decoded.ignored} />
              {/* La clé redessine tous les écrans d'un coup quand on masque ou affiche les montants. */}
              <div key={amountsHidden ? 'masques' : 'visibles'}>
                {isSetUp ? <PageContent route={route} /> : <Welcome />}
              </div>
            </AppContext.Provider>
          )}
        </div>
      </main>
    </>
  );
}

/**
 * Bouton « œil » : masque les montants (« ••• € ») le temps de montrer l'écran à quelqu'un.
 * Le choix est réglé avant le premier affichage, puis retenu sur cet appareil.
 */
function useAmountsHidden(): [boolean, () => void] {
  const [hidden, setHidden] = useState(() => {
    const initial = loadAmountsHidden();
    setAmountsHidden(initial);
    return initial;
  });
  const toggle = () => {
    const next = !hidden;
    setAmountsHidden(next);
    saveAmountsHidden(next);
    setHidden(next);
  };
  return [hidden, toggle];
}

/** L'appel à Claude n'existe que dans la page publiée (et peut être refusé) : null sinon. */
function useSample(): ClaudeSample | null {
  const [sample, setSample] = useState<ClaudeSample | null>(null);
  useEffect(() => {
    if (store.kind !== 'claude') {
      return;
    }
    let active = true;
    getClaudeRuntime()
      ?.use('sample')
      .then(
        (value) => {
          if (active) {
            // `sample` est une fonction : React l'appellerait comme une mise à jour si on la passait telle quelle.
            setSample(() => value);
          }
        },
        (error: unknown) => console.error('Appel à Claude indisponible.', error),
      );
    return () => {
      active = false;
    };
  }, []);
  return sample;
}

/**
 * Après un changement d'écran : retour en haut, et le titre du nouvel écran reçoit le focus (lecteurs d'écran).
 * Vaut aussi pour le passage de l'accueil au tableau de bord (fin d'un import) et l'inverse (tout effacer).
 * Le premier écran affiché après le chargement ne déplace rien.
 */
function useFocusOnNavigation(screen: string | null) {
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (screen === null) {
      return;
    }
    const before = previous.current;
    previous.current = screen;
    if (before === null || before === screen) {
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById('page-title')?.focus();
  }, [screen]);
}
