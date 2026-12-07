// Les états d'un écran qui attend des données : chargement, rien à afficher, erreur.
import type { ReactNode } from 'react';

export function LoadingState() {
  return (
    <div className="dashboard" role="status">
      <span className="sr-only">Chargement de vos données…</span>
      <div className="skeleton skeleton-filters" />
      <div className="skeleton skeleton-hero" />
      <div className="dashboard-grid">
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  children: ReactNode;
  /** Boutons ou liens pour sortir de l'état vide. */
  actions?: ReactNode;
}

export function EmptyState({ title, children, actions }: EmptyStateProps) {
  return (
    <section className="card state" aria-label={title}>
      <h2>{title}</h2>
      <p>{children}</p>
      {actions !== undefined && <div className="state-actions">{actions}</div>}
    </section>
  );
}

interface ErrorStateProps {
  message: string;
  /** Absent : réessayer ne servirait à rien (la page l'explique dans le message). */
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <section className="card state" role="alert" aria-labelledby="error-title">
      <h2 id="error-title">Impossible de charger vos données</h2>
      <p>{message}</p>
      {onRetry !== undefined && (
        <div className="state-actions">
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            Réessayer
          </button>
        </div>
      )}
    </section>
  );
}
