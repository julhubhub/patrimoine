// Le QG : le haut de la page d'accueil quand le jeu est actif. La saison, le duo, le patrimoine avec la part
// de votre effort et la « météo » des marchés, la course contre le fantôme de votre plan, et la prochaine action.
import { useMemo, type CSSProperties } from 'react';
import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { hqOf, titleOf, type Hq } from '../../domain/hq';
import { JOURNEY } from '../../domain/journey';
import { formatEuro, formatShare, formatSignedEuro } from '../../domain/money';
import { formatMonthLong, formatMonthName } from '../../domain/month';
import { questBoard } from '../../domain/questBoard';
import { PlayerAvatar } from '../adventure/PlayerAvatar';
import { actionView, CELL_LABELS, ghostText, seasonRange, weatherOf } from './hqText';
import { QuestBoard } from './QuestBoard';
import '../adventure/adventure.css';
import './hq.css';

export function HqPanel() {
  const { data, today, canWrite } = useApp();
  const hq = useMemo(() => hqOf(data, today), [data, today]);
  const board = useMemo(() => (hq === null ? null : questBoard(data, hq.game, today)), [data, hq, today]);
  const names = useMemo(
    () => new Map((data.settings?.people ?? []).map((person) => [person.id, person.name])),
    [data.settings],
  );
  if (hq === null || board === null) {
    return null;
  }
  return (
    <div className="hq">
      <SeasonAndDuo hq={hq} />
      <Wealth hq={hq} />
      <NextActionLink hq={hq} canWrite={canWrite} />
      <QuestBoard board={board} names={names} />
      <Route hq={hq} />
    </div>
  );
}

function SeasonAndDuo({ hq }: { hq: Hq }) {
  const { data } = useApp();
  const people = data.settings?.people ?? [];
  const { season } = hq;
  return (
    <section className="card hq-hero" aria-labelledby="hq-season-title">
      <p className="hq-kicker">
        Saison {season.number} · {seasonRange(season.start)}
      </p>
      <h2 id="hq-season-title" className="hq-title">
        Chapitre {season.chapter} sur 6
      </h2>
      <ol className="hq-pass" aria-label="Les six mois de la saison">
        {season.cells.map((cell) => (
          <li key={cell.month} className={`is-${cell.state}`}>
            <span className="hq-pass-bar" aria-hidden="true" />
            <span className="hq-pass-month" aria-hidden="true">
              {formatMonthName(cell.month).charAt(0).toUpperCase()}
            </span>
            <span className="sr-only">
              {formatMonthName(cell.month)} : {CELL_LABELS[cell.state]}
            </span>
          </li>
        ))}
      </ol>

      <div className={`hq-duo${hq.game.players.length === 2 ? ' is-pair' : ''}`}>
        {hq.game.players.map((player, position) => {
          const name = people.find((person) => person.id === player.personId)?.name ?? '?';
          const span = player.nextLevel - player.levelStart;
          const done = player.xp - player.levelStart;
          const ring = { '--p': `${Math.round((done / span) * 100)}%` } as CSSProperties;
          return (
            <div key={player.personId} className={`hq-player${position === 1 ? ' is-second' : ''}`}>
              <div
                className={`hq-ring player-ring-${position % 2 === 0 ? 'one' : 'two'}`}
                style={ring}
                role="progressbar"
                aria-label={`XP de ${name} vers le niveau ${player.level + 1}`}
                aria-valuemin={0}
                aria-valuemax={span}
                aria-valuenow={done}
              >
                <PlayerAvatar name={name} position={position} size="large" />
              </div>
              <p className="hq-level">Niv. {player.level}</p>
              <p className="hq-player-name">{name}</p>
              <p className="hq-player-title">{titleOf(player.level)}</p>
              <p className="muted hq-player-xp">
                {done} / {span} XP
              </p>
            </div>
          );
        })}
        {hq.game.players.length === 2 && (
          <div className="hq-combo">
            {hq.combo >= 2 ? (
              <>
                <strong>
                  <span aria-hidden="true">🔥</span> ×{hq.combo}
                </strong>
                <span>combo duo</span>
                <span className="muted">mois tenus à deux</span>
              </>
            ) : (
              <>
                <strong aria-hidden="true">🤝</strong>
                <span>combo duo</span>
                <span className="muted">tenez vos plans le même mois</span>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Spark({ values }: { values: readonly number[] }) {
  if (values.length < 2) {
    return null;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * 300;
    const y = 44 - ((value - min) / range) * 40;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  const line = `M${points.join(' L')}`;
  return (
    <svg className="hq-spark" viewBox="0 0 300 48" preserveAspectRatio="none" aria-hidden="true">
      <path className="hq-spark-area" d={`${line} L300 48 L0 48 Z`} />
      <path className="hq-spark-line" d={line} />
    </svg>
  );
}

function Wealth({ hq }: { hq: Hq }) {
  const weather = hq.market === null ? null : weatherOf(hq.market, hq.total);
  return (
    <section className="card hq-wealth" aria-labelledby="hq-wealth-title">
      <h2 id="hq-wealth-title" className="hq-kicker">
        Patrimoine · fin {formatMonthLong(hq.month)}
      </h2>
      <p className="hq-total">{formatEuro(hq.total)}</p>
      <Spark values={hq.spark} />
      {hq.saved !== null && hq.market !== null && weather !== null ? (
        <div className="hq-split">
          <div className="hq-tile">
            <p className="hq-tile-label">
              <span aria-hidden="true">💪</span> Votre effort
            </p>
            <p className={`hq-tile-value ${hq.saved >= 0 ? 'is-up' : 'is-down'}`}>{formatSignedEuro(hq.saved)}</p>
            <p className="muted hq-tile-note">compte pour l’XP</p>
          </div>
          <div className="hq-tile">
            <p className="hq-tile-label">
              <span aria-hidden="true">{weather.icon}</span> Météo : {weather.label.toLowerCase()}
            </p>
            <p className={`hq-tile-value ${hq.market >= 0 ? 'is-up' : 'is-down'}`}>{formatSignedEuro(hq.market)}</p>
            <p className="muted hq-tile-note">les marchés : 0 XP</p>
          </div>
        </div>
      ) : (
        hq.change !== null && (
          <p className="muted">
            {formatSignedEuro(hq.change)} depuis le bilan précédent. La part de votre effort et celle des marchés ne
            peuvent pas être séparées ce mois-ci (un versement manque ou un mois n’a pas de bilan).
          </p>
        )
      )}
      <p className="muted hq-footnote">L’effort compte encore l’abondement de l’employeur.</p>
    </section>
  );
}

function Route({ hq }: { hq: Hq }) {
  const { from, to } = hq.camp;
  const position = (amount: number) =>
    to === from ? 100 : Math.min(100, Math.max(0, ((amount - from) / (to - from)) * 100));
  const me = position(hq.total);
  const ghost = hq.ghost === null ? null : position(hq.ghost.value);
  return (
    <section className="card hq-route" aria-labelledby="hq-route-title">
      <h2 id="hq-route-title" className="hq-kicker">
        Route des {formatEuro(JOURNEY.target)} · vous contre votre fantôme
      </h2>
      <div className="hq-road" aria-hidden="true">
        <span className="hq-road-done" style={{ width: `${me}%` }} />
        {ghost !== null && (
          <span className="hq-marker is-ghost" style={{ left: `${ghost}%` }}>
            👻
          </span>
        )}
        <span className="hq-marker is-me" style={{ left: `${me}%` }}>
          ★
        </span>
      </div>
      <p className="hq-road-ends muted">
        <span>{from === 0 ? 'Départ' : formatEuro(from)}</span>
        <span>
          <span aria-hidden="true">⛺</span> {formatEuro(to)}
        </span>
      </p>
      {hq.ghost === null ? (
        <p className="hq-route-text">Votre fantôme partira avec vous : il apparaît au deuxième bilan.</p>
      ) : (
        <>
          <p className={`hq-route-text ${hq.ghost.gap >= 0 ? 'is-ahead' : 'is-behind'}`}>{ghostText(hq.ghost)}</p>
          <p className="muted hq-footnote">
            Le fantôme suit votre plan à la lettre depuis fin {formatMonthLong(hq.ghost.start)} : l’épargne prévue au
            Budget, placée à {formatShare(JOURNEY.annualRate)} par an. Il vaut {formatEuro(hq.ghost.value)}.
          </p>
        </>
      )}
      <a className="hq-more" href={routeHref('aventure')}>
        Voir toute la route
      </a>
    </section>
  );
}

function NextActionLink({ hq, canWrite }: { hq: Hq; canWrite: boolean }) {
  if (!canWrite && hq.next.kind === 'checkin') {
    return null;
  }
  const view = actionView(hq.next);
  return (
    <a className={`hq-cta${hq.next.kind === 'clear' ? ' is-calm' : ''}`} href={routeHref(view.page)}>
      <span className="hq-cta-text">
        <strong>{view.title}</strong>
        <span>{view.detail}</span>
      </span>
      {view.xp !== null && <span className="hq-cta-xp">{view.xp}</span>}
    </a>
  );
}
