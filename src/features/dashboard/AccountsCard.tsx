import { useId } from 'react';
import { formatEuro, formatSignedEuro } from '../../domain/money';
import { formatMonthLong, sinceText, type MonthKey } from '../../domain/month';
import { isLocked, type AccountRow, type TypeGroup } from '../../domain/networth';
import { ACCOUNT_TYPE_LABELS, type Person } from '../../domain/types';

interface AccountsCardProps {
  groups: TypeGroup[];
  people: Person[];
  month: MonthKey;
  /** Mois du bilan précédent, auquel chaque compte est comparé ; null s'il n'y en a pas. */
  previousMonth: MonthKey | null;
  /** Affiche le titulaire de chaque compte (vue de tout le foyer). */
  showOwner: boolean;
}

/** Liste des comptes, regroupés par famille, avec leur solde et leur variation depuis le bilan précédent. */
export function AccountsCard({ groups, people, month, previousMonth, showOwner }: AccountsCardProps) {
  const since = previousMonth === null ? 'en un mois' : sinceText(previousMonth, month);
  const titleId = useId();
  const names = new Map(people.map((person) => [person.id, person.name]));

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Comptes
        </h2>
        <p className="card-sub">
          Soldes fin {formatMonthLong(month)} · variation {since}
        </p>
      </div>
      {groups.length === 0 ? (
        <p className="card-sub">Aucun compte pour cette personne.</p>
      ) : (
        <div className="groups">
          {groups.map((group) => (
            <section key={group.type} aria-label={ACCOUNT_TYPE_LABELS[group.type]}>
              <div className="group-head">
                <h3>{ACCOUNT_TYPE_LABELS[group.type]}</h3>
                <span className="group-total">{formatEuro(group.total)}</span>
              </div>
              <ul className="accounts">
                {group.accounts.map((row) => (
                  <AccountItem
                    key={row.account.id}
                    row={row}
                    month={month}
                    since={since}
                    ownerName={showOwner ? names.get(row.account.ownerId) : undefined}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}

interface AccountItemProps {
  row: AccountRow;
  month: MonthKey;
  /** Période de la variation (« en un mois », « depuis fin septembre 2026 »). */
  since: string;
  ownerName: string | undefined;
}

function AccountItem({ row, month, since, ownerName }: AccountItemProps) {
  const details: string[] = [];
  if (ownerName !== undefined) {
    details.push(ownerName);
  }
  // Tournures sans « de » devant le mois, pour éviter « de octobre » au lieu de « d'octobre ».
  if (isLocked(row.account, month)) {
    const { lockedUntil } = row.account;
    details.push(
      lockedUntil !== undefined
        ? `Déblocage en ${formatMonthLong(lockedUntil.slice(0, 7))}`
        : row.account.type === 'retirement'
          ? 'Bloqué jusqu’à la retraite'
          : 'Bloqué',
    );
  }
  if (row.isStale) {
    details.push(`Non mis à jour depuis ${formatMonthLong(row.asOf)}`);
  }
  return (
    <li className="account">
      <div>
        <p className="account-name">{row.account.name}</p>
        {details.length > 0 && <p className="account-meta">{details.join(' · ')}</p>}
      </div>
      <div className="account-figures">
        <p className="account-balance">{formatEuro(row.balance)}</p>
        <MonthChange row={row} since={since} />
      </div>
    </li>
  );
}

function MonthChange({ row, since }: { row: AccountRow; since: string }) {
  // Solde repris d'un mois précédent : afficher « 0 € » laisserait croire que le compte n'a pas bougé.
  if (row.isStale) {
    return <p className="account-change">Variation inconnue</p>;
  }
  const change = row.monthChange;
  if (change === null) {
    return <p className="account-change">Nouveau ce mois-ci</p>;
  }
  const rounded = Math.round(change);
  const direction = rounded > 0 ? 'is-up' : rounded < 0 ? 'is-down' : '';
  return (
    <p className={`account-change ${direction}`.trim()}>
      {formatSignedEuro(change)}
      {/* La période est dans l'en-tête de la carte ; répétée ici pour les lecteurs d'écran. */}
      <span className="sr-only"> {since}</span>
    </p>
  );
}
