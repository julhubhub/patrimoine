// Réglages : afficher ou couper le jeu (mode sobre), sur cet appareil seulement ;
// et le départ du jeu (« Repartir au niveau 1 »), commun au foyer.
import { useId, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { saveGameOn, useGameOn } from '../../app/gameSetting';
import { routeHref } from '../../app/routes';
import { SaveStatus, useSaveAction } from '../../components/forms';
import { defaultCheckinMonth } from '../../domain/checkin';
import { withGameStart } from '../../domain/game';
import { formatMonthLong, type MonthKey } from '../../domain/month';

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
        Le QG, l’<a href={routeHref('aventure')}>Aventure</a> et la carte du mois après chaque bilan : XP, niveaux, séries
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
      <GameStart />
    </section>
  );
}

/** Le départ du jeu : à partir de quel bilan l'XP compte. Commun au foyer, donc enregistré dans la base. */
function GameStart() {
  const { data, actions, canWrite, today } = useApp();
  const save = useSaveAction();
  const [confirming, setConfirming] = useState(false);
  const settings = data.settings;
  if (settings === null) {
    return null;
  }
  const start = settings.gameStart;
  const due = defaultCheckinMonth(today);

  async function apply(month: MonthKey | null) {
    if (settings !== null && (await save.run(() => actions.saveSettings(withGameStart(settings, month))))) {
      setConfirming(false);
    }
  }

  return (
    <div className="game-start">
      <h3 className="game-start-title">Départ du jeu</h3>
      {start === undefined ? (
        <p className="muted">
          Aujourd’hui, tout votre historique compte pour l’XP. Pour commencer l’aventure ensemble, vous pouvez repartir
          au niveau 1 : seuls les bilans depuis {formatMonthLong(due)} rapporteront de l’XP. Aucune donnée n’est
          effacée, et vous pourrez revenir en arrière.
        </p>
      ) : (
        <p className="muted">
          Le jeu compte depuis {formatMonthLong(start)} : les bilans d’avant restent dans vos graphiques, sans XP.
        </p>
      )}
      {canWrite && start === undefined && !confirming && (
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setConfirming(true)}>
          Repartir au niveau 1
        </button>
      )}
      {canWrite && start === undefined && confirming && (
        <div className="game-start-confirm" role="group" aria-label="Confirmer le nouveau départ">
          <p>Tout le monde repart du niveau 1, pour vous deux. On y va ?</p>
          <button
            type="button"
            className="btn btn-primary btn-small"
            disabled={save.state.kind === 'saving'}
            onClick={() => void apply(due)}
          >
            Oui, repartir au niveau 1
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirming(false)}>
            Annuler
          </button>
        </div>
      )}
      {canWrite && start !== undefined && (
        <button
          type="button"
          className="btn btn-ghost btn-small"
          disabled={save.state.kind === 'saving'}
          onClick={() => void apply(null)}
        >
          Compter de nouveau tout l’historique
        </button>
      )}
      <SaveStatus state={save.state} />
    </div>
  );
}
