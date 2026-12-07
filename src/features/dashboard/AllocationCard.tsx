import { useId } from 'react';
import { formatEuro, formatShare } from '../../domain/money';
import { formatMonthLong } from '../../domain/month';
import type { Availability, TypeGroup } from '../../domain/networth';
import { LIQUIDITY_HINTS, LIQUIDITY_LABELS, LIQUIDITY_LEVELS, type Liquidity, ACCOUNT_TYPE_LABELS } from '../../domain/types';

interface AllocationCardProps {
  groups: TypeGroup[];
  availability: Availability;
}

/**
 * Répartition par famille de comptes, en barres classées de la plus grosse à la plus petite
 * (plus lisibles qu'un graphique en anneau), puis la part de l'argent bloqué.
 */
export function AllocationCard({ groups, availability }: AllocationCardProps) {
  const titleId = useId();
  const parts = groups.filter((group) => group.total > 0);
  // Les familles arrivent triées : la première est la plus grosse et sert d'échelle.
  const largestShare = parts[0]?.share ?? 0;

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Répartition
        </h2>
      </div>
      {parts.length === 0 ? (
        <p className="card-sub">Rien à répartir pour l'instant.</p>
      ) : (
        <ul className="ranked">
          {parts.map((group) => (
            <li key={group.type} className="ranked-row">
              <span className="ranked-name">
                {ACCOUNT_TYPE_LABELS[group.type]} <span className="ranked-amount">· {formatEuro(group.total)}</span>
              </span>
              <span className="ranked-value">{formatShare(group.share)}</span>
              <span className="ranked-track" aria-hidden="true">
                <span className="ranked-bar" style={{ width: `${(group.share / largestShare) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <AvailabilitySplit availability={availability} />
    </section>
  );
}

const LEVEL_CLASSES: Record<Liquidity, string> = {
  available: 'is-available',
  mobilizable: 'is-mobilizable',
  locked: 'is-locked',
};

function AvailabilitySplit({ availability }: { availability: Availability }) {
  const { nextUnlock } = availability;
  const parts = LIQUIDITY_LEVELS.map((level) => ({ level, amount: availability[level] }));
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  // La barre et les parts n'ont de sens que si tout est positif et qu'il y a au moins deux niveaux.
  const showBar = parts.every((part) => part.amount >= 0) && parts.filter((part) => part.amount > 0).length >= 2;
  const shown = parts.filter((part) => part.level === 'available' || part.amount !== 0);

  return (
    <>
      <h3 className="subhead">Disponibilité</h3>
      {shown.length === 1 ? (
        <p className="split-note">Tout est disponible : aucun compte n'est mobilisable avec délai ou bloqué.</p>
      ) : (
        <>
          {showBar && (
            <div className="split" aria-hidden="true">
              {parts
                .filter((part) => part.amount > 0)
                .map((part) => (
                  <span key={part.level} className={`split-part ${LEVEL_CLASSES[part.level]}`} style={{ flexGrow: part.amount }} />
                ))}
            </div>
          )}
          <ul className="split-legend">
            {shown.map((part) => (
              <li key={part.level}>
                <span>
                  <span className={`swatch ${LEVEL_CLASSES[part.level]}`} aria-hidden="true" />
                  {LIQUIDITY_LABELS[part.level]}
                </span>
                <span className="figure">
                  {formatEuro(part.amount)}
                  {showBar && ` · ${formatShare(part.amount / total)}`}
                </span>
              </li>
            ))}
          </ul>
          {nextUnlock !== null && (
            <p className="split-note">Premier déblocage : {formatMonthLong(nextUnlock.slice(0, 7))}.</p>
          )}
          <details className="split-help">
            <summary>Que veulent dire ces niveaux ?</summary>
            <ul>
              {LIQUIDITY_LEVELS.map((level) => (
                <li key={level}>
                  <strong>{LIQUIDITY_LABELS[level]}</strong> : {LIQUIDITY_HINTS[level].charAt(0).toLowerCase()}
                  {LIQUIDITY_HINTS[level].slice(1)}
                </li>
              ))}
            </ul>
            <p>Le niveau se change compte par compte dans les Réglages.</p>
          </details>
        </>
      )}
    </>
  );
}
