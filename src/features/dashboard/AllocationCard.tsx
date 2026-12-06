import { useId } from 'react';
import { formatEuro, formatShare } from '../../domain/money';
import { formatMonthLong } from '../../domain/month';
import type { Availability, TypeGroup } from '../../domain/networth';
import { ACCOUNT_TYPE_LABELS } from '../../domain/types';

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

function AvailabilitySplit({ availability }: { availability: Availability }) {
  const { available, locked, nextUnlock } = availability;
  const total = available + locked;
  // La barre n'a de sens que si les deux parts sont positives.
  const showBar = locked > 0 && available >= 0;

  return (
    <>
      <h3 className="subhead">Disponibilité</h3>
      {locked <= 0 ? (
        <p className="split-note">Tout est disponible : aucun compte n'est bloqué.</p>
      ) : (
        <>
          {showBar && (
            <div className="split" aria-hidden="true">
              {available > 0 && <span className="split-part is-available" style={{ flexGrow: available }} />}
              <span className="split-part is-locked" style={{ flexGrow: locked }} />
            </div>
          )}
          <ul className="split-legend">
            <li>
              <span>
                <span className="swatch is-available" aria-hidden="true" />
                Disponible
              </span>
              <span className="figure">
                {formatEuro(available)}
                {showBar && ` · ${formatShare(available / total)}`}
              </span>
            </li>
            <li>
              <span>
                <span className="swatch is-locked" aria-hidden="true" />
                Bloqué
              </span>
              <span className="figure">
                {formatEuro(locked)}
                {showBar && ` · ${formatShare(locked / total)}`}
              </span>
            </li>
          </ul>
          {nextUnlock !== null && (
            <p className="split-note">Premier déblocage : {formatMonthLong(nextUnlock.slice(0, 7))}.</p>
          )}
        </>
      )}
    </>
  );
}
