import { formatEuro } from './domain/money';

// Écran provisoire : le tableau de bord arrive à l'étape 3.
export function App() {
  return (
    <main className="band">
      <div className="wrap">
        <h1>Notre patrimoine</h1>
        <p className="lead">
          Le socle technique est prêt. Le tableau de bord arrive à l'étape suivante.
        </p>
        <section className="panel" aria-label="Exemple de montant">
          <p className="label">Exemple de montant (fictif)</p>
          <p className="figure">{formatEuro(48250)}</p>
        </section>
      </div>
    </main>
  );
}
