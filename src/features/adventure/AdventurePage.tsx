// Écran « Notre aventure » : le chemin vers le cap du foyer, les étapes, les niveaux de chacun et l'album des mois.
import { useMemo, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { PageHead } from '../../components/forms';
import { EmptyState } from '../../components/States';
import { gameState, XP_RULES } from '../../domain/game';
import { JOURNEY, journeyOf } from '../../domain/journey';
import { formatEuro, formatShare } from '../../domain/money';
import { QUEST_XP } from '../../domain/quests';
import { formatMonthLong } from '../../domain/month';
import { cardStamp, cardTitle, horizonText } from './adventureText';
import { MonthCard } from './MonthCard';
import { PlayerAvatar } from './PlayerAvatar';
import './adventure.css';

export function AdventurePage() {
  const { data } = useApp();
  const [openMonth, setOpenMonth] = useState<string | null>(null);
  const state = useMemo(() => gameState(data), [data]);
  const journey = useMemo(() => journeyOf(data), [data]);
  const people = data.settings?.people ?? [];

  if (journey === null) {
    return (
      <div className="stack">
        <PageHead title="Notre aventure" />
        <EmptyState
          title="L’aventure commence au premier bilan"
          actions={
            <a className="btn btn-primary" href={routeHref('bilan')}>
              Faire le bilan du mois
            </a>
          }
        >
          Chaque bilan vous rapporte de l’XP et une carte dans votre album, et vous rapproche de votre cap.
        </EmptyState>
      </div>
    );
  }

  const next = journey.milestones.find((milestone) => milestone.reachedMonth === null);
  const lastReached = [...journey.milestones].reverse().find((milestone) => milestone.reachedMonth !== null);
  const shown = journey.milestones.filter(
    (milestone) => milestone === lastReached || (milestone.reachedMonth === null && milestone.amount <= JOURNEY.target),
  );
  const gap = journey.requiredMonthly === null ? null : journey.requiredMonthly - journey.plannedMonthly;
  const album = [...state.months].reverse();

  return (
    <div className="stack">
      <PageHead
        title="Notre aventure"
        intro="Votre cap, les étapes du chemin et ce que chacun gagne à chaque bilan. On gagne pour ses efforts, jamais parce que la bourse monte."
      />

      <section className="card adventure-cap" aria-labelledby="cap-title">
        <h2 id="cap-title" className="card-title">
          Cap : {formatEuro(journey.target)}
          {journey.targetMonth !== null && ` fin ${journey.targetMonth.slice(0, 4)}`}
        </h2>
        <p className="adventure-total">{formatEuro(journey.total)}</p>
        <div
          className="adventure-track"
          role="progressbar"
          aria-label="Chemin parcouru vers le cap"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(journey.progress * 100)}
        >
          <span style={{ width: `${Math.max(journey.progress * 100, 1)}%` }} />
        </div>
        <p className="muted">
          {formatShare(journey.progress)} du chemin, au bilan de fin {formatMonthLong(journey.month)}.
        </p>
        {journey.targetMonth === null ? (
          <p className="adventure-pill">
            Indiquez vos années de naissance dans les <a href={routeHref('reglages')}>Réglages</a> pour dater le cap
            (vos {JOURNEY.age} ans).
          </p>
        ) : gap !== null && gap > 0 ? (
          <p className="adventure-pill is-behind">
            Pour l’atteindre à vos {JOURNEY.age} ans : {formatEuro(journey.requiredMonthly ?? 0)} par mois dès maintenant,
            soit {formatEuro(gap)} de plus que les {formatEuro(journey.plannedMonthly)} prévus.
          </p>
        ) : (
          <p className="adventure-pill is-ahead">
            Dans les temps : vos {formatEuro(journey.plannedMonthly)} prévus par mois suffisent pour vos {JOURNEY.age} ans.
          </p>
        )}
        <p className="muted adventure-hypothesis">
          {journey.projectedMonth === null
            ? 'À ce rythme, le cap reste hors d’atteinte : chaque hausse de votre épargne prévue rapproche la date.'
            : `À ce rythme : cap atteint ${horizonText(journey.projectedMonth, journey.month)}.`}{' '}
          Hypothèses : {formatShare(JOURNEY.annualRate)} de rendement par an, versements en hausse de{' '}
          {formatShare(JOURNEY.yearlyGrowth)} par an.
          {journey.targetInTodayEuros !== null &&
            ` À la date visée, ${formatEuro(journey.target)} vaudront environ ${formatEuro(journey.targetInTodayEuros)} d’aujourd’hui (inflation de ${formatShare(JOURNEY.inflation)}).`}
        </p>
      </section>

      <section className="card" aria-labelledby="steps-title">
        <h2 id="steps-title" className="card-title">
          Les étapes
        </h2>
        <ol className="adventure-steps">
          {shown.map((milestone) => {
            const isNext = milestone === next;
            return (
              <li
                key={milestone.amount}
                className={milestone.reachedMonth !== null ? 'is-done' : isNext ? 'is-next' : undefined}
              >
                <strong>{formatEuro(milestone.amount)}</strong>
                <span className="muted">
                  {milestone.reachedMonth !== null
                    ? `atteint fin ${formatMonthLong(milestone.reachedMonth)}`
                    : milestone.estimatedMonth !== null
                      ? horizonText(milestone.estimatedMonth, journey.month)
                      : 'hors d’atteinte à ce rythme'}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="muted">Bientôt : une récompense à choisir ensemble pour chaque étape.</p>
      </section>

      <section className="card" aria-labelledby="duo-title">
        <h2 id="duo-title" className="card-title">
          Votre duo
        </h2>
        <ul className="adventure-players">
          {state.players.map((player, position) => {
            const name = people.find((person) => person.id === player.personId)?.name ?? '?';
            const span = player.nextLevel - player.levelStart;
            const done = player.xp - player.levelStart;
            return (
              <li key={player.personId} className="adventure-player">
                <PlayerAvatar name={name} position={position} size="large" />
                <p className="adventure-player-name">{name}</p>
                <p className="game-badge">Niveau {player.level}</p>
                <div
                  className="adventure-xp"
                  role="progressbar"
                  aria-label={`XP de ${name} vers le niveau ${player.level + 1}`}
                  aria-valuemin={0}
                  aria-valuemax={span}
                  aria-valuenow={done}
                >
                  <span style={{ width: `${(done / span) * 100}%` }} />
                </div>
                <p className="muted adventure-player-meta">
                  {done} / {span} XP · {player.xp} au total
                </p>
                <p className="muted adventure-player-meta">
                  {player.streak >= 2 ? `Série : ${player.streak} mois` : `Meilleure série : ${player.bestStreak} mois`}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card" aria-labelledby="album-title">
        <h2 id="album-title" className="card-title">
          L’album
        </h2>
        <p className="card-sub">{album.length} cartes</p>
        <ul className="adventure-album">
          {album.map((item) => (
            <li key={item.month}>
              <button type="button" className="album-card" onClick={() => setOpenMonth(item.month)}>
                <span aria-hidden="true">{cardStamp(item)}</span>
                <span className="album-card-title">
                  {cardTitle(item)} <span className="muted">{item.month.slice(0, 4)}</span>
                </span>
                <span className="muted">+{item.players.reduce((sum, player) => sum + player.xp, 0)} XP</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <details className="card adventure-rules">
        <summary>Comment gagner de l’XP</summary>
        <ul>
          <li>Bilan du mois fait : +{XP_RULES.checkin} chacun, +{XP_RULES.early} s’il est fait avant le {XP_RULES.earlyDay}.</li>
          <li>
            Épargne du mois : +{XP_RULES.savingsPerPlan} pour 100 % de son propre plan (jusqu’à +
            {XP_RULES.savingsPerPlan * XP_RULES.savingsCap} à 150 %). Le plan, c’est l’épargne prévue au Budget.
          </li>
          <li>
            Série : à partir de 2 mois de plan tenu ({formatShare(XP_RULES.keptRatio)} ou plus), +{XP_RULES.streakStep} par
            mois de série, {XP_RULES.streakCap} au plus. Une série cassée ne fait rien perdre.
          </li>
          <li>Sang-froid : vos placements baissent d’au moins 3 % sur le mois et vous ne retirez rien : +{XP_RULES.calm}.</li>
          <li>Conseil de Claude marqué « Fait » : +{XP_RULES.quest} chacun.</li>
          <li>Mois repris de l’Excel : +{XP_RULES.imported} chacun.</li>
          <li>Mois parfait à deux (les deux plans tenus) : +{QUEST_XP.duo} chacun.</li>
          <li>
            Quête du conseil réussie au bilan (épargne de précaution renforcée, compte courant allégé, PEA ouvert) : +
            {QUEST_XP.advice}.
          </li>
          <li>Boss du trimestre vaincu (les dégâts prévus sur votre objectif le plus proche) : +{QUEST_XP.boss} chacun.</li>
          <li>
            Défis de saison : plan tenu {QUEST_XP.seasonPlanMonths} mois sur 6, +{QUEST_XP.seasonPlan} ; les 6 bilans
            de la saison, +{QUEST_XP.seasonCheckins} chacun.
          </li>
          <li>Jamais d’XP pour une hausse de la bourse, jamais de points en moins.</li>
        </ul>
      </details>

      {openMonth !== null && <MonthCard month={openMonth} onClose={() => setOpenMonth(null)} />}
    </div>
  );
}
