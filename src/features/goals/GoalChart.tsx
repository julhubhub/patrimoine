// Courbe de projection d'un objectif : le montant prévu mois par mois, la ligne du montant visé,
// une info-bulle au survol et le tableau des chiffres.
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
  type DotItemDotProps,
  type TooltipContentProps,
} from 'recharts';
import { formatCompactEuro, formatEuro } from '../../domain/money';
import { formatMonthLong, formatMonthShort } from '../../domain/month';
import { tablePoints, type GoalProjection, type ProjectionPoint } from '../../domain/projection';

/** La courbe et son tableau ; rien quand il n'y a pas au moins deux mois à montrer (date passée). */
export function GoalChart({ projection }: { projection: GoalProjection }) {
  const { series, goal } = projection;
  const first = series[0];
  const last = series.at(-1);
  if (series.length < 2 || first === undefined || last === undefined) {
    return null;
  }
  const values = series.map((point) => point.value);
  const lowest = Math.min(0, ...values);
  const highest = Math.max(goal.target, ...values);
  // Montants complets sous 10 000 €, montants courts au-delà : une seule écriture par axe.
  const formatTick = Math.max(Math.abs(lowest), highest) >= 10_000 ? formatCompactEuro : formatEuro;
  const lastIndex = series.length - 1;

  return (
    <div className="goal-chart-block">
      <p className="sr-only">
        Projection : {formatEuro(first.value)} fin {formatMonthLong(first.month)}, {formatEuro(last.value)} prévus fin{' '}
        {formatMonthLong(last.month)}, pour un objectif de {formatEuro(goal.target)}. Le détail est dans le tableau « Voir
        les chiffres ».
      </p>
      {/* Légende plutôt qu'une étiquette sur la ligne : elle ne peut pas chevaucher la courbe. */}
      <ul className="chart-legend" aria-hidden="true">
        <li>
          <span className="line-key" />
          Montant prévu
        </li>
        <li>
          <span className="line-key is-target" />
          Objectif : {formatEuro(goal.target)}
        </li>
      </ul>
      <div className="chart goal-chart">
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
          <Tooltip content={GoalTooltip} cursor={{ stroke: 'var(--axis)', strokeWidth: 1 }} isAnimationActive={false} />
          <ReferenceLine
            y={goal.target}
            stroke="var(--muted)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            ifOverflow="extendDomain"
          />
          <Area
            type="monotone"
            dataKey="value"
            name="Montant prévu"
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
          <caption className="sr-only">Montant prévu à la fin de chaque période, au rythme prévu</caption>
          <thead>
            <tr>
              <th scope="col">Fin de mois</th>
              <th scope="col">Montant prévu</th>
            </tr>
          </thead>
          <tbody>
            {tablePoints(series).map((point) => (
              <tr key={point.month}>
                <th scope="row">{formatMonthLong(point.month)}</th>
                <td>{formatEuro(point.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

// Seul le dernier point (la date visée) porte un repère, cerclé de la couleur de la carte.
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

function GoalTooltip({ active, payload }: TooltipContentProps) {
  // Les données de la courbe sont les nôtres : chaque point est un ProjectionPoint.
  const point = payload?.[0]?.payload as ProjectionPoint | undefined;
  if (!active || point === undefined) {
    return null;
  }
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-value">{formatEuro(point.value)}</p>
      <p className="chart-tooltip-label">
        <span className="line-key" aria-hidden="true" />
        Fin {formatMonthLong(point.month)}
      </p>
    </div>
  );
}
