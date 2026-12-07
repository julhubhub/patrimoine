import { useId } from 'react';
import { formatEuro, formatSignedEuro, formatSignedPercent } from '../../domain/money';
import { formatMonthLong, sinceText, type MonthKey } from '../../domain/month';
import type { DashboardSummary, Period, Variation } from '../../domain/networth';

interface NetWorthHeroProps {
  summary: DashboardSummary;
  /** Titre de la carte, selon la personne affichée. */
  title: string;
  period: Period;
  /** Affiche le total de chaque personne (vue de tout le foyer). */
  showOwners: boolean;
}

/** Le chiffre principal : patrimoine total, ses variations, et ce qu'il faut savoir. */
export function NetWorthHero({ summary, title, period, showOwners }: NetWorthHeroProps) {
  const titleId = useId();
  const firstMonth = summary.series[0]?.month;
  const chips: { key: string; variation: Variation; context: string }[] = [];
  if (summary.changes.sincePrevious !== null && summary.previousMonth !== null) {
    chips.push({
      key: 'month',
      variation: summary.changes.sincePrevious,
      context: sinceText(summary.previousMonth, summary.month),
    });
  }
  if (period === 'year' && summary.changes.year !== null) {
    chips.push({ key: 'period', variation: summary.changes.year, context: 'sur 1 an' });
  }
  if (period === 'all' && summary.changes.sinceStart !== null && firstMonth !== undefined) {
    chips.push({
      key: 'period',
      variation: summary.changes.sinceStart,
      context: `depuis ${formatMonthLong(firstMonth)}`,
    });
  }

  return (
    <section className="card" aria-labelledby={titleId}>
      <h2 id={titleId} className="hero-label">
        {title} · fin {formatMonthLong(summary.month)}
      </h2>
      <p className="hero-figure">{formatEuro(summary.total)}</p>
      {chips.length > 0 && (
        <ul className="changes" aria-label="Variations">
          {chips.map((chip) => (
            <ChangeChip key={chip.key} variation={chip.variation} context={chip.context} />
          ))}
        </ul>
      )}
      {showOwners && summary.owners.length > 1 && (
        <dl className="owners">
          {summary.owners.map(({ person, total }) => (
            <div className="owner" key={person.id}>
              <dt>{person.name}</dt>
              <dd>{formatEuro(total)}</dd>
            </div>
          ))}
        </dl>
      )}
      {summary.staleCount > 0 && <p className="notice">{staleMessage(summary.staleCount, summary.month)}</p>}
    </section>
  );
}

function ChangeChip({ variation, context }: { variation: Variation; context: string }) {
  const rounded = Math.round(variation.amount);
  const direction = rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat';
  const icon = direction === 'up' ? '▲' : direction === 'down' ? '▼' : '=';
  return (
    <li className={`change is-${direction}`}>
      <span aria-hidden="true">{icon}</span>
      <span>
        <strong>{formatSignedEuro(variation.amount)}</strong>
        {variation.ratio !== null && ` (${formatSignedPercent(variation.ratio)})`} {context}
      </span>
    </li>
  );
}

function staleMessage(count: number, month: MonthKey): string {
  const monthText = formatMonthLong(month);
  return count === 1
    ? `1 compte n'a pas été mis à jour en ${monthText} : son dernier solde connu est repris.`
    : `${count} comptes n'ont pas été mis à jour en ${monthText} : leur dernier solde connu est repris.`;
}
