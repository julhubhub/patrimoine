// Le tableau des quêtes du QG : trois onglets (mois, trimestre, saison), l'XP en jeu et l'avancement de chaque quête.
import { useState } from 'react';
import { routeHref } from '../../app/routes';
import { SegmentedControl, type SegmentOption } from '../../components/SegmentedControl';
import { formatEuro, formatShare } from '../../domain/money';
import { formatMonthLong } from '../../domain/month';
import { boardCounts, type QuestBoard as Board, type QuestItem } from '../../domain/questBoard';
import { seasonRange } from './hqText';
import {
  progressRatio,
  progressText,
  quarterRange,
  questIcon,
  SOURCE_LABELS,
  STATUS_LABELS,
  xpText,
} from './questText';

type Tab = 'month' | 'quarter' | 'season';

const TABS: readonly SegmentOption<Tab>[] = [
  { value: 'month', label: 'Mois' },
  { value: 'quarter', label: 'Trimestre' },
  { value: 'season', label: 'Saison' },
];

interface QuestBoardProps {
  board: Board;
  names: ReadonlyMap<string, string>;
}

export function QuestBoard({ board, names }: QuestBoardProps) {
  const [tab, setTab] = useState<Tab>('month');
  const counts = boardCounts(board);
  return (
    <section className="card hq-quests" aria-labelledby="hq-quests-title">
      <p className="hq-kicker">Tableau des quêtes</p>
      <h2 id="hq-quests-title" className="hq-title">
        {counts.done} {counts.done > 1 ? 'réussies' : 'réussie'} sur {counts.total}
      </h2>
      <div className="hq-quest-tabs">
        <SegmentedControl legend="Période des quêtes" options={TABS} value={tab} onChange={setTab} />
      </div>

      {tab === 'month' && (
        <>
          <p className="muted hq-quest-period">Bilan de {formatMonthLong(board.month)}</p>
          <QuestList items={board.monthQuests} names={names} />
        </>
      )}

      {tab === 'quarter' && (
        <>
          <p className="muted hq-quest-period">Trimestre : {quarterRange(board.quarter)}</p>
          {board.boss === null || board.bossQuest === null ? (
            <p className="hq-quest-empty">
              Pas de boss ce trimestre. Il en faut un : un <a href={routeHref('objectifs')}>objectif</a> avec au moins un
              compte lié, dont la date n’est pas passée.
            </p>
          ) : (
            <BossCard board={board} names={names} />
          )}
        </>
      )}

      {tab === 'season' && (
        <>
          <p className="muted hq-quest-period">Saison : {seasonRange(board.season)}</p>
          <QuestList items={board.seasonQuests} names={names} />
        </>
      )}
    </section>
  );
}

function QuestList({ items, names }: { items: readonly QuestItem[]; names: ReadonlyMap<string, string> }) {
  const peopleCount = names.size;
  return (
    <ul className="hq-quest-list">
      {items.map((item) => (
        <li key={item.id} className={`hq-quest is-${item.status}`}>
          <span className="hq-quest-icon" aria-hidden="true">
            {item.status === 'done' ? '✓' : questIcon(item)}
          </span>
          <div className="hq-quest-body">
            <p className="hq-quest-title">{item.title}</p>
            <p className="hq-quest-meta">
              <span className="hq-quest-source">{SOURCE_LABELS[item.source]}</span> · {STATUS_LABELS[item.status]}
              {item.personIds.length < peopleCount &&
                ` · ${item.personIds.map((id) => names.get(id) ?? '?').join(' et ')}`}
            </p>
            {item.progress !== undefined && (
              <>
                <div className="hq-quest-bar" aria-hidden="true">
                  <span style={{ width: `${progressRatio(item.progress) * 100}%` }} />
                </div>
                <p className="muted hq-quest-progress">
                  {progressText(item.progress)}
                  {item.progress.kind === 'count' && ' mois'}
                </p>
              </>
            )}
          </div>
          <span className="hq-quest-xp">{xpText(item, names, peopleCount)}</span>
        </li>
      ))}
    </ul>
  );
}

function BossCard({ board, names }: { board: Board; names: ReadonlyMap<string, string> }) {
  const { boss, bossQuest } = board;
  if (boss === null || bossQuest === null) {
    return null;
  }
  const life = boss.goal.target > 0 ? boss.hp / boss.goal.target : 0;
  return (
    <div className={`hq-boss is-${bossQuest.status}`}>
      <p className="hq-boss-name">
        <span aria-hidden="true">{bossQuest.status === 'done' ? '🏆' : '🐉'}</span> {boss.goal.name}
      </p>
      <div
        className="hq-boss-hp"
        role="meter"
        aria-label={`Points de vie restants de l’objectif ${boss.goal.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(life * 100)}
      >
        <span style={{ width: `${life * 100}%` }} />
      </div>
      <p className="muted hq-boss-text">
        {formatEuro(boss.hp)} de points de vie sur {formatEuro(boss.goal.target)} ({formatShare(life)}). Chaque euro réuni
        pour l’objectif lui en retire.
      </p>
      <p className="hq-boss-text">
        {boss.damage === null
          ? 'Les dégâts se comptent dès qu’un bilan existe avant le trimestre.'
          : bossQuest.status === 'done'
            ? `Vaincu ce trimestre : ${formatEuro(boss.damage)} de dégâts pour ${formatEuro(boss.damageTarget)} visés.`
            : `Dégâts ce trimestre : ${formatEuro(Math.max(0, boss.damage))} sur ${formatEuro(boss.damageTarget)} pour le vaincre.`}
      </p>
      <p className="hq-quest-meta">
        <span className="hq-quest-source">Boss</span> · {STATUS_LABELS[bossQuest.status]} ·{' '}
        <strong>{xpText(bossQuest, names, names.size)}</strong>
      </p>
    </div>
  );
}
