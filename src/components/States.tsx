// Les trois états d'un écran qui attend des données : chargement, rien à afficher, erreur.

export function LoadingState() {
  return (
    <div className="dashboard" role="status">
      <span className="sr-only">Chargement de vos comptes…</span>
      <div className="skeleton skeleton-filters" />
      <div className="skeleton skeleton-hero" />
      <div className="dashboard-grid">
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
      </div>
    </div>
  );
}

export function EmptyState() {
  return (
    <section className="card state" aria-labelledby="empty-title">
      <h2 id="empty-title">Aucun compte pour l'instant</h2>
      <p>Vos comptes, leur évolution et leur répartition apparaîtront ici après votre premier bilan mensuel.</p>
    </section>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <section className="card state" role="alert" aria-labelledby="error-title">
      <h2 id="error-title">Impossible de charger vos données</h2>
      <p>{message}</p>
      <button type="button" className="button" onClick={onRetry}>
        Réessayer
      </button>
    </section>
  );
}
