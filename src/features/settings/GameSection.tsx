// Réglages : afficher ou couper le jeu (mode sobre), sur cet appareil seulement.
import { useId } from 'react';
import { saveGameOn, useGameOn } from '../../app/gameSetting';
import { routeHref } from '../../app/routes';

export function GameSection() {
  const titleId = useId();
  const checkboxId = useId();
  const gameOn = useGameOn();
  return (
    <section className="card" aria-labelledby={titleId}>
      <h2 id={titleId} className="card-title">
        Le jeu
      </h2>
      <p className="muted">
        L’onglet <a href={routeHref('aventure')}>Aventure</a> et la carte du mois après chaque bilan : XP, niveaux, séries
        et étapes vers votre cap. Ce choix vaut pour cet appareil : chacun décide pour soi.
      </p>
      <p className="game-toggle">
        <input
          id={checkboxId}
          type="checkbox"
          checked={!gameOn}
          onChange={(event) => saveGameOn(!event.target.checked)}
        />
        <label htmlFor={checkboxId}>Mode sobre : masquer le jeu</label>
      </p>
    </section>
  );
}
