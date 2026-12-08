// La carte du mois : ce que chacun a gagné, affichée après le bilan et rangée dans l'album.
// Une vraie fenêtre modale (<dialog>) : le focus y reste, Échap la ferme, le focus revient où il était.
import { useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { gameState, levelsBefore } from '../../domain/game';
import { formatShare } from '../../domain/money';
import { cardStamp, cardTitle, gainRows, REASON_LABELS } from './adventureText';
import { PlayerAvatar } from './PlayerAvatar';
import './adventure.css';

interface MonthCardProps {
  month: string;
  onClose: () => void;
}

export function MonthCard({ month, onClose }: MonthCardProps) {
  const { data } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const people = useMemo(() => data.settings?.people ?? [], [data.settings]);
  const state = useMemo(() => gameState(data), [data]);
  const item = state.months.find((candidate) => candidate.month === month);
  const before = useMemo(() => levelsBefore(state, month), [state, month]);
  const ready = item !== undefined;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (ready && dialog !== null && !dialog.open) {
      dialog.showModal();
    }
  }, [ready]);

  if (item === undefined) {
    return null;
  }
  const order = people.map((person) => person.id);
  const nameOf = (personId: string) => people.find((person) => person.id === personId)?.name ?? '?';
  const index = state.months.indexOf(item) + 1;

  return (
    <dialog ref={dialogRef} className="month-card" aria-labelledby="month-card-title" onClose={onClose}>
      <div className="month-card-body">
        <p className="month-card-stamp" aria-hidden="true">
          {cardStamp(item)}
        </p>
        <h2 id="month-card-title" className="month-card-title">
          {cardTitle(item)}
        </h2>
        <p className="month-card-sub">Carte n° {index} de votre album</p>

        <ul className="month-card-players">
          {item.players.map((player, position) => {
            const levelBefore = before.get(player.personId) ?? 1;
            const levelNow = levelOfMonth(state, month, player.personId);
            return (
              <li key={player.personId} className="month-card-player">
                <PlayerAvatar name={nameOf(player.personId)} position={position} />
                <span className="month-card-name">{nameOf(player.personId)}</span>
                <span className="month-card-ratio">{player.ratio === null ? '—' : formatShare(player.ratio)}</span>
                <span className="muted month-card-hint">{player.ratio === null ? 'plan inconnu' : 'de son plan'}</span>
                <span className="month-card-xp">+{player.xp} XP</span>
                {levelNow > levelBefore ? (
                  <span className="game-badge is-up">Niveau {levelNow} atteint !</span>
                ) : player.streak >= 2 ? (
                  <span className="game-badge">Série : {player.streak} mois</span>
                ) : (
                  <span className="game-badge">Niveau {levelNow}</span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="month-card-gains">
          <h3 className="game-section-title">Gagné ce mois-ci</h3>
          <ul>
            {gainRows(item, order).map((row, position) => (
              <li key={`${row.reason}-${row.personId}-${position}`}>
                <span>
                  {REASON_LABELS[row.reason]}
                  {people.length > 1 && <span className="muted"> · {nameOf(row.personId)}</span>}
                  {row.detail !== null && <span className="muted month-card-detail">{row.detail}</span>}
                </span>
                <strong>+{row.xp}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div className="month-card-actions">
          <button type="button" className="btn btn-primary" onClick={() => dialogRef.current?.close()}>
            Continuer
          </button>
          <a className="btn btn-secondary" href={routeHref('aventure')} onClick={() => dialogRef.current?.close()}>
            Voir notre aventure
          </a>
        </div>
      </div>
    </dialog>
  );
}

/** Niveau d'une personne à la fin d'un mois donné. */
function levelOfMonth(state: ReturnType<typeof gameState>, month: string, personId: string): number {
  const next = state.months.find((item) => item.month > month)?.month;
  if (next === undefined) {
    return state.players.find((player) => player.personId === personId)?.level ?? 1;
  }
  return levelsBefore(state, next).get(personId) ?? 1;
}
