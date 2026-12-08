// Le tableau des quêtes de l'espace d'une personne : trois onglets (mois, trimestre, saison), ce qui lui manque,
// l'XP en jeu, et à droite de chaque ligne un bouton qui mène là où agir.
import { useState } from 'react';
import { routeHref } from '../../app/routes';
import { SegmentedControl, type SegmentOption } from '../../components/SegmentedControl';
import { formatEuro, formatShare } from '../../domain/money';
import { addMonths, formatMonthLong, formatMonthName } from '../../domain/month';
import { boardCounts, type QuestBoard as Board, type QuestItem } from '../../domain/questBoard';
import { seasonRange } from './hqText';
import { progressRatio, progressText, quarterRange, questIcon, SOURCE_LABELS, STATUS_LABELS } from './questText';
import { questLink, spaceXpText, type ActionLink, type TodoView } from './spaceText';

type Tab = 'month' | 'quarter' | 'season';

const TABS: readonly SegmentOption<Tab>[] = [
  { value: 'month', label: 'Mois' },
  { value: 'quarter', label: 'Trimestre' },
  { value: 'season', label: 'Saison' },
];

interface QuestBoardProps {
  /** Le tableau déjà réduit à l'espace de la personne (boardFor). */
  board: Board;
  personId: string;
  peopleCount: number;
  /** Ce qui lui manque, en tête du mois. */
  todos: readonly TodoView[];
  /** Une précision sous certaines quêtes (« 2 comptes sur 3 à jour », « Sam n'a pas encore validé »). */
  notes: Readonly<Record<string, string>>;
  /** Faux en lecture seule : pas de bouton vers un écran de saisie. */
  canWrite: boolean;
}

function linkHref(link: ActionLink): string {
  return routeHref(link.page, link.param, link.sub);
}

export function QuestBoard({ board, personId, peopleCount, todos, notes, canWrite }: QuestBoardProps) {
  const [tab, setTab] = useState<Tab>('month');
  const counts = boardCounts(board);
  const open = board.monthQuests.filter((item) => item.status === 'open');
  const actions = open.filter((item) => questLink(item, board.month, personId) !== null).length + todos.length;
  const stake = open.reduce((sum, item) => sum + item.xp, 0);
  const link = (item: QuestItem) => {
    const found = questLink(item, board.month, personId);
    // En lecture seule, seuls les écrans à lire restent proposés.
    return found !== null && (canWrite || found.page !== 'bilan') ? found : null;
  };
  return (
    <section className="card hq-quests" aria-labelledby="hq-quests-title">
      <p className="hq-kicker">Bilan de {formatMonthLong(board.month)}</p>
      <h2 id="hq-quests-title" className="hq-title">
        {actions === 0 ? 'Rien à faire pour l’instant' : actions === 1 ? 'Il vous reste 1 action' : `Il vous reste ${actions} actions`}
      </h2>
      <p className="muted hq-quest-period">
        {stake > 0 ? `Jusqu’à +${stake} XP en jeu ce mois-ci · ` : ''}
        {counts.done} {counts.done > 1 ? 'quêtes réussies' : 'quête réussie'} sur {counts.total}
      </p>
      <div className="hq-quest-tabs">
        <SegmentedControl legend="Période des quêtes" options={TABS} value={tab} onChange={setTab} />
      </div>

      {tab === 'month' && (
        <ul className="hq-quest-list">
          {todos.map((todo) => (
            <li key={todo.title} className="hq-quest is-open is-todo">
              <span className="hq-quest-icon" aria-hidden="true">
                {todo.icon}
              </span>
              <div className="hq-quest-body">
                <p className="hq-quest-title">{todo.title}</p>
                <p className="hq-quest-meta">
                  <span className="hq-quest-source">Il vous manque</span> · {todo.detail}
                </p>
              </div>
              {(canWrite || todo.link.page !== 'bilan') && (
                <a className="hq-quest-go" href={linkHref(todo.link)}>
                  {todo.link.label}
                </a>
              )}
            </li>
          ))}
          {board.monthQuests.map((item) => (
            <QuestRow key={item.id} item={item} note={notes[item.id]} link={link(item)} peopleCount={peopleCount} />
          ))}
        </ul>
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
            <BossCard board={board} peopleCount={peopleCount} />
          )}
        </>
      )}

      {tab === 'season' && (
        <>
          <p className="muted hq-quest-period">Saison : {seasonRange(board.season)}</p>
          {board.seasonQuests.length === 0 && (
            <p className="muted">
              Pendant le Prologue, pas encore de défis de saison : ils commencent avec la Saison 1, en{' '}
              {formatMonthName(addMonths(board.season, 6))}.
            </p>
          )}
          <ul className="hq-quest-list">
            {board.seasonQuests.map((item) => (
              <QuestRow key={item.id} item={item} note={notes[item.id]} link={null} peopleCount={peopleCount} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function QuestRow({
  item,
  note,
  link,
  peopleCount,
}: {
  item: QuestItem;
  note: string | undefined;
  link: ActionLink | null;
  peopleCount: number;
}) {
  return (
    <li className={`hq-quest is-${item.status}`}>
      <span className="hq-quest-icon" aria-hidden="true">
        {item.status === 'done' ? '✓' : questIcon(item)}
      </span>
      <div className="hq-quest-body">
        <p className="hq-quest-title">{item.title}</p>
        <p className="hq-quest-meta">
          <span className="hq-quest-source">{SOURCE_LABELS[item.source]}</span> · {STATUS_LABELS[item.status]}
          {note !== undefined && ` · ${note}`}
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
        <span className="hq-quest-xp">{spaceXpText(item, peopleCount)}</span>
      </div>
      {link !== null && (
        <a className="hq-quest-go" href={linkHref(link)}>
          {link.label}
        </a>
      )}
    </li>
  );
}

function BossCard({ board, peopleCount }: { board: Board; peopleCount: number }) {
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
        <strong>{spaceXpText(bossQuest, peopleCount)}</strong>
      </p>
    </div>
  );
}
