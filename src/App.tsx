import { useEffect, useState } from 'react';
import { ErrorState, LoadingState } from './components/States';
import { getRepository } from './data/repository';
import type { Household } from './domain/types';
import { Dashboard } from './features/dashboard/Dashboard';
import type { Appearance } from './theme/appearance';
import { AppearanceMenu } from './theme/AppearanceMenu';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; household: Household };

const repository = getRepository();

export function App({ initialAppearance }: { initialAppearance: Appearance }) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  // Chaque nouvel essai relance le chargement.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    repository.load().then(
      (household) => {
        if (!cancelled) {
          setState({ status: 'ready', household });
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setState({ status: 'error', message: error instanceof Error ? error.message : String(error) });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  };

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <h1 className="brand">Notre patrimoine</h1>
          <div className="topbar-actions">
            {repository.isDemo && (
              <span className="pill">
                Démo<span className="pill-detail"> · données fictives</span>
              </span>
            )}
            <AppearanceMenu initial={initialAppearance} />
          </div>
        </div>
      </header>
      <main className="page" aria-busy={state.status === 'loading'}>
        <div className="wrap">
          {state.status === 'loading' && <LoadingState />}
          {state.status === 'error' && <ErrorState message={state.message} onRetry={retry} />}
          {state.status === 'ready' && <Dashboard household={state.household} />}
        </div>
      </main>
    </>
  );
}
