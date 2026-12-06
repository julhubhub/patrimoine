import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  type DotItemDotProps,
  type TooltipContentProps,
} from 'recharts';
import { formatCompactEuro, formatEuro, formatSignedEuro } from '../../domain/money';
import { formatMonthLong, formatMonthShort } from '../../domain/month';
import type { SeriesPoint } from '../../domain/networth';

/** Courbe du patrimoine mois par mois, avec info-bulle et tableau des chiffres. */
export function EvolutionCard({ series }: { series: SeriesPoint[] }) {
  const titleId = useId();
  const first = series[0];
  const last = series.at(-1);

  if (first === undefined || last === undefined) {
    return (
      <section className="card" aria-labelledby={titleId}>
        <h2 id={titleId} className="card-title">
          Évolution
        </h2>
        <p className="card-sub">Pas encore d'historique à afficher.</p>
      </section>
    );
  }

  const totals = series.map((point) => point.total);
  const lowest = Math.min(...totals);
  const highest = Math.max(...totals);
  // Montants complets sous 10 000 €, montants courts au-delà : une seule écriture par axe.
  const formatTick = Math.max(Math.abs(lowest), Math.abs(highest)) >= 10_000 ? formatCompactEuro : formatEuro;
  const lastIndex = series.length - 1;

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Évolution
        </h2>
        <p className="card-sub">
          {formatMonthLong(first.month)} – {formatMonthLong(last.month)}
        </p>
      </div>
      <p className="sr-only">
        Courbe du patrimoine : {formatEuro(first.total)} fin {formatMonthLong(first.month)},{' '}
        {formatEuro(last.total)} fin {formatMonthLong(last.month)}. Le détail mois par mois est dans le tableau
        « Voir les chiffres ».
      </p>
      <div className="chart">
        {/* Marge à droite : place pour la moitié du dernier mois, centré sous le dernier point. */}
        <AreaChart responsive width="100%" height="100%" data={series} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="month"
            tickFormatter={formatMonthShort}
            tickLine={false}
            axisLine={{ stroke: 'var(--axis)' }}
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            tickMargin={8}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={formatTick}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            width={68}
            // Une aire part de zéro : partir plus haut exagérerait les écarts.
            domain={lowest >= 0 ? [0, 'auto'] : ['auto', 'auto']}
          />
          <Tooltip content={EvolutionTooltip} cursor={{ stroke: 'var(--axis)', strokeWidth: 1 }} isAnimationActive={false} />
          <Area
            type="monotone"
            dataKey="total"
            name="Patrimoine"
            stroke="var(--chart-main)"
            strokeWidth={2}
            fill="var(--chart-main)"
            fillOpacity={0.1}
            dot={(props: DotItemDotProps) => renderEndDot(props, lastIndex)}
            activeDot={{ r: 5, fill: 'var(--chart-main)', stroke: 'var(--surface)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </div>
      <details className="table-view">
        <summary>Voir les chiffres</summary>
        <table className="data-table">
          <caption className="sr-only">Patrimoine à la fin de chaque mois, du plus récent au plus ancien</caption>
          <thead>
            <tr>
              <th scope="col">Mois</th>
              <th scope="col">Patrimoine</th>
              <th scope="col">En un mois</th>
            </tr>
          </thead>
          <tbody>
            {withMonthlyChange(series)
              .reverse()
              .map(({ point, change }) => (
                <tr key={point.month}>
                  <th scope="row">{formatMonthLong(point.month)}</th>
                  <td>{formatEuro(point.total)}</td>
                  <td>{change === null ? '—' : formatSignedEuro(change)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

// Seul le dernier point (le mois du dernier bilan) porte un repère, cerclé de la couleur de la carte.
function renderEndDot({ index, cx, cy }: DotItemDotProps, lastIndex: number) {
  if (index !== lastIndex || cx === undefined || cy === undefined) {
    return <g key={`dot-${index}`} />;
  }
  return (
    <circle
      key={`dot-${index}`}
      cx={cx}
      cy={cy}
      r={4}
      fill="var(--chart-main)"
      stroke="var(--surface)"
      strokeWidth={2}
    />
  );
}

function EvolutionTooltip({ active, payload }: TooltipContentProps) {
  // Les données de la courbe sont les nôtres : chaque point est un SeriesPoint.
  const point = payload?.[0]?.payload as SeriesPoint | undefined;
  if (!active || point === undefined) {
    return null;
  }
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-value">{formatEuro(point.total)}</p>
      <p className="chart-tooltip-label">
        <span className="line-key" aria-hidden="true" />
        Fin {formatMonthLong(point.month)}
      </p>
    </div>
  );
}

function withMonthlyChange(series: readonly SeriesPoint[]) {
  return series.map((point, index) => {
    const previous = series[index - 1];
    return { point, change: previous === undefined ? null : point.total - previous.total };
  });
}
