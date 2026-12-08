// Le QG : la page d'accueil quand le jeu est actif. Un espace par personne (son avatar, son niveau, sa saison,
// ce qui lui reste à faire avec un bouton vers le bon écran), puis le patrimoine du foyer en bref.
// Le détail des comptes est dans l'onglet « Patrimoine ». Décision : docs/DECISIONS.md (« Deux espaces au QG »).
import { useMemo, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { linkViewer, personOfViewer, saveSpace, spaceOf, useRememberedSpace } from '../../app/space';
import { SaveStatus, useSaveAction } from '../../components/forms';
import { nextUnlock } from '../../domain/avatar';
import { coinsOf, emptyWardrobe, nextGift, visibleItems, type WornItems } from '../../domain/shop';
import { personDoneAt } from '../../domain/checkin';
import type { Player } from '../../domain/game';
import { hqOf, seasonOf, titleOf, type Hq, type Season } from '../../domain/hq';
import { formatEuro, formatSignedEuro } from '../../domain/money';
import { addMonths, formatMonthLong, formatMonthName, type MonthKey } from '../../domain/month';
import { boardFor, questBoard } from '../../domain/questBoard';
import { partProgress, todosOf } from '../../domain/todos';
import type { AppData, Person } from '../../domain/types';
import { PlayerAvatar } from '../adventure/PlayerAvatar';
import { Avatar } from '../avatar/Avatar';
import { AvatarEditor } from '../avatar/AvatarEditor';
import { CapCard } from './CapCard';
import { ShopPanel } from '../shop/ShopPanel';
import { giftLabel, wornTitle } from '../shop/shopText';
import { seasonRange, weatherOf } from './hqText';
import { QuestBoard } from './QuestBoard';
import { shortMonth, todoView, TRAIL_LABELS, trailTitle } from './spaceText';
import '../adventure/adventure.css';
import './hq.css';

export function HqPanel() {
  const { data, today, canWrite, viewerId } = useApp();
  const people = useMemo(() => data.settings?.people ?? [], [data.settings]);
  const hq = useMemo(() => hqOf(data, today), [data, today]);
  const board = useMemo(() => (hq === null ? null : questBoard(data, hq.game, today)), [data, hq, today]);
  const remembered = useRememberedSpace();
  const [chosen, setChosen] = useState<string | null>(null);
  // Le panneau ouvert sous la carte du joueur : l'atelier de l'avatar ou la boutique.
  const [panel, setPanel] = useState<'avatar' | 'shop' | null>(null);
  // L'espace ouvert : celui choisi ici, sinon celui de la personne reconnue, sinon le dernier choisi sur l'appareil.
  const spaceId =
    chosen !== null && people.some((person) => person.id === chosen) ? chosen : spaceOf(people, viewerId, remembered);
  const position = people.findIndex((person) => person.id === spaceId);
  const person = people[position];
  const player = hq?.game.players.find((item) => item.personId === spaceId);
  if (hq === null || board === null || person === undefined || player === undefined) {
    return null;
  }

  function choose(id: string) {
    setChosen(id);
    setPanel(null);
    saveSpace(id);
  }

  const viewer = personOfViewer(people, viewerId);
  const plans = new Map(hq.game.players.map((item) => [item.personId, item.plan]));
  const wardrobe = data.wardrobes?.find((item) => item.personId === person.id) ?? emptyWardrobe(person.id);
  const todos = todosOf(data, hq.game, person.id, board.month).map((todo) => todoView(todo, person.id));

  return (
    <div className="hq">
      {people.length > 1 && (
        <SpaceTabs
          people={people}
          hq={hq}
          month={board.month}
          value={person.id}
          viewerPersonId={viewer?.id ?? null}
          onChange={choose}
        />
      )}
      {viewerId !== null && viewer === null && canWrite && people.length > 1 && (
        <ViewerLink people={people} viewerId={viewerId} onLinked={choose} />
      )}
      <PlayerCard
        person={person}
        player={player}
        position={position}
        isViewer={viewer?.id === person.id}
        combo={people.length === 2 ? hq.combo : 0}
        canWrite={canWrite}
        items={visibleItems(wardrobe, player.level)}
        coins={Math.max(0, coinsOf(player.xp, wardrobe).balance)}
        panel={panel}
        onPanel={(next) => setPanel((current) => (current === next ? null : next))}
      />
      {panel === 'avatar' && (
        <AvatarEditor person={person} level={player.level} position={position} onClose={() => setPanel(null)} />
      )}
      {panel === 'shop' && (
        <ShopPanel person={person} position={position} level={player.level} xp={player.xp} onClose={() => setPanel(null)} />
      )}
      <CapCard person={person} position={position} year={Number(board.month.slice(0, 4))} plans={plans} people={people} />
      <SeasonTrail season={seasonOf(data, hq.game, board.month, person.id)} current={board.month} />
      <QuestBoard
        board={boardFor(board, person.id)}
        personId={person.id}
        peopleCount={people.length}
        todos={todos}
        notes={questNotes(data, board.month, person, people)}
        canWrite={canWrite}
      />
      <Wealth hq={hq} />
      <nav className="hq-links" aria-label="Plus loin">
        <a href={routeHref('aventure')}>
          <span aria-hidden="true">🗺️</span> Notre aventure
        </a>
        <a href={routeHref('patrimoine')}>
          <span aria-hidden="true">📊</span> Le détail du patrimoine
        </a>
      </nav>
    </div>
  );
}

// Les précisions sous certaines quêtes : l'avancement de sa partie du bilan, et où en est l'autre pour le duo.
function questNotes(data: AppData, month: MonthKey, person: Person, people: readonly Person[]): Record<string, string> {
  const record = data.months.find((item) => item.month === month);
  const notes: Record<string, string> = {};
  const part = partProgress(data, person.id, month);
  if (personDoneAt(record, person.id) === null && part.total > 0) {
    notes[`checkin-${person.id}`] = `${part.updated} compte${part.updated > 1 ? 's' : ''} sur ${part.total} déjà à jour`;
  }
  const partner = people.find((item) => item.id !== person.id);
  if (partner !== undefined) {
    const partnerDone = personDoneAt(record, partner.id) !== null;
    const meDone = personDoneAt(record, person.id) !== null;
    notes.duo = partnerDone
      ? meDone
        ? 'les deux parties sont validées'
        : `${partner.name} a validé sa partie : à vous`
      : `${partner.name} n’a pas encore validé sa partie`;
  }
  return notes;
}

/** L'avatar de la personne, ou sa pastille tant qu'il n'est pas créé. */
function Face({
  person,
  level,
  position,
  size,
  items,
}: {
  person: Person;
  level: number;
  position: number;
  size: number;
  items?: WornItems;
}) {
  return person.avatar === undefined ? (
    <PlayerAvatar name={person.name} position={position} size={size > 48 ? 'large' : 'small'} />
  ) : (
    <Avatar look={person.avatar} level={level} size={size} position={position} items={items} />
  );
}

function SpaceTabs({
  people,
  hq,
  month,
  value,
  viewerPersonId,
  onChange,
}: {
  people: readonly Person[];
  hq: Hq;
  month: MonthKey;
  value: string;
  viewerPersonId: string | null;
  onChange: (id: string) => void;
}) {
  const { data } = useApp();
  const record = hq.game.months.find((item) => item.month === month);
  return (
    <fieldset className="hq-spaces">
      <legend className="sr-only">Espace affiché</legend>
      {people.map((person, position) => {
        const level = hq.game.players.find((player) => player.personId === person.id)?.level ?? 1;
        const done = record?.players.find((player) => player.personId === person.id)?.done === true;
        return (
          <label key={person.id} className="hq-space">
            <input
              type="radio"
              name="hq-space"
              value={person.id}
              checked={person.id === value}
              onChange={() => onChange(person.id)}
            />
            <span className="hq-space-body">
              <Face
                person={person}
                level={level}
                position={position}
                size={28}
                items={visibleItems(data.wardrobes?.find((item) => item.personId === person.id), level)}
              />
              <span className="hq-space-name">
                {person.name}
                {person.id === viewerPersonId && <span className="hq-space-me"> · vous</span>}
              </span>
              <span className={`hq-space-state${done ? ' is-done' : ''}`} aria-hidden="true">
                {done ? '✓' : '⏳'}
              </span>
              <span className="sr-only">{done ? ', bilan du mois validé' : ', bilan du mois à faire'}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

// Relier ce compte claude.ai à une personne : son espace s'ouvrira directement, sur tous ses appareils.
function ViewerLink({
  people,
  viewerId,
  onLinked,
}: {
  people: readonly Person[];
  viewerId: string;
  onLinked: (id: string) => void;
}) {
  const { data, actions } = useApp();
  const save = useSaveAction();
  async function link(personId: string) {
    const settings = data.settings;
    if (settings !== null && (await save.run(() => actions.saveSettings(linkViewer(settings, personId, viewerId))))) {
      onLinked(personId);
    }
  }
  return (
    <section className="card hq-whoami" aria-label="Ouvrir directement votre espace">
      <p className="hq-whoami-text">
        <strong>Qui êtes-vous ?</strong>{' '}
        <span className="muted">Votre espace s’ouvrira directement à chaque visite, sur tous vos appareils.</span>
      </p>
      <div className="hq-whoami-actions">
        {people.map((person) => (
          <button
            key={person.id}
            type="button"
            className="btn btn-secondary btn-small"
            disabled={save.state.kind === 'saving'}
            onClick={() => void link(person.id)}
          >
            Je suis {person.name}
          </button>
        ))}
      </div>
      <SaveStatus state={save.state} savedText="C’est noté" />
    </section>
  );
}

function PlayerCard({
  person,
  player,
  position,
  isViewer,
  combo,
  canWrite,
  items,
  coins,
  panel,
  onPanel,
}: {
  person: Person;
  player: Player;
  position: number;
  isViewer: boolean;
  combo: number;
  canWrite: boolean;
  items: WornItems;
  coins: number;
  panel: 'avatar' | 'shop' | null;
  onPanel: (panel: 'avatar' | 'shop') => void;
}) {
  const span = player.nextLevel - player.levelStart;
  const done = player.xp - player.levelStart;
  // Le prochain déblocage : une évolution de l'avatar ou un cadeau de la boutique, le plus proche des deux.
  const tierUnlock = nextUnlock(player.level);
  const gift = nextGift(player.level);
  const unlock =
    gift !== null && (tierUnlock === null || (gift.gift ?? 0) <= tierUnlock.level)
      ? { level: gift.gift ?? 0, label: giftLabel(gift) }
      : tierUnlock;
  const title = wornTitle(items.title);
  return (
    <section className="card hq-me" aria-labelledby="hq-me-name">
      <div className="hq-me-face">
        <Face person={person} level={player.level} position={position} size={104} items={items} />
      </div>
      <div className="hq-me-info">
        <p className="hq-level-row">
          <span className="hq-level">Niv. {player.level}</span>
          <span className="hq-coins">
            <span aria-hidden="true">🪙</span> {coins}
            <span className="sr-only"> pièce{coins > 1 ? 's' : ''}</span>
          </span>
        </p>
        <h2 id="hq-me-name" className="hq-me-name">
          {person.name}
          {isViewer && <span className="hq-space-me"> · vous</span>}
        </h2>
        <p className="muted hq-me-title">
          {titleOf(player.level)}
          {title !== null && <> · {title}</>}
          {player.streak >= 2 && (
            <>
              {' '}
              · <span aria-hidden="true">🔥</span> série de {player.streak} mois
            </>
          )}
          {combo >= 2 && (
            <>
              {' '}
              · <span aria-hidden="true">🤝</span> combo duo ×{combo}
            </>
          )}
        </p>
        <div
          className="hq-xpbar"
          role="progressbar"
          aria-label={`XP de ${person.name} vers le niveau ${player.level + 1}`}
          aria-valuemin={0}
          aria-valuemax={span}
          aria-valuenow={done}
        >
          <span style={{ width: `${Math.round((done / span) * 100)}%` }} />
        </div>
        <p className="muted hq-me-xp">
          {done} / {span} XP
          {unlock !== null && ` · niv. ${unlock.level} : ${unlock.label}`}
        </p>
        <div className="hq-me-actions">
          {canWrite && (
            <button
              type="button"
              className="btn btn-ghost btn-small hq-me-edit"
              aria-expanded={panel === 'avatar'}
              onClick={() => onPanel('avatar')}
            >
              {person.avatar === undefined ? 'Créer l’avatar' : 'Modifier l’avatar'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-small hq-me-edit"
            aria-expanded={panel === 'shop'}
            onClick={() => onPanel('shop')}
          >
            <span aria-hidden="true">🛍️</span> Boutique
          </button>
        </div>
      </div>
    </section>
  );
}

function SeasonTrail({ season, current }: { season: Season; current: MonthKey }) {
  const last = season.cells.length - 1;
  return (
    <section className="card hq-trail" aria-labelledby="hq-trail-title">
      <p className="hq-kicker">
        {season.number === 0
          ? `Prologue · ${seasonRange(season.start, season.end)}`
          : `Saison ${season.number} · ${seasonRange(season.start)}`}
      </p>
      <h2 id="hq-trail-title" className="hq-title">
        {trailTitle(season.chapter, current, season.cells.length)}
      </h2>
      {season.number === 0 && (
        <p className="muted hq-trail-intro">
          Vos premiers pas : tout le monde part du niveau 1. La Saison 1 et ses défis commencent en{' '}
          {formatMonthName(addMonths(season.end, 1))}.
        </p>
      )}
      <ol className="hq-trail-list">
        {season.cells.map((cell, index) => (
          <li key={cell.month} className={`is-${cell.state}`}>
            <span className="hq-trail-dot" aria-hidden="true">
              {cell.state === 'kept'
                ? '★'
                : cell.state === 'done'
                  ? '✓'
                  : cell.state === 'missed'
                    ? '–'
                    : cell.state === 'current'
                      ? index + 1
                      : index === last
                        ? '🎁'
                        : ''}
            </span>
            <span className="hq-trail-month" aria-hidden="true">
              {shortMonth(cell.month)}
            </span>
            <span className="sr-only">
              {formatMonthName(cell.month)} : {TRAIL_LABELS[cell.state]}
            </span>
          </li>
        ))}
      </ol>
      <p className="hq-trail-legend" aria-hidden="true">
        <span>★ plan tenu</span>
        <span>✓ bilan fait</span>
        <span>– manqué</span>
        <span>{season.number === 0 ? '🎁 puis la Saison 1' : '🎁 fin de saison'}</span>
      </p>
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
        Notre patrimoine · fin {formatMonthLong(hq.month)}
      </h2>
      <p className="hq-total">{formatEuro(hq.total)}</p>
      <Spark values={hq.spark} />
      {hq.saved !== null && hq.market !== null && weather !== null ? (
        <div className="hq-split">
          <div className="hq-tile">
            <p className="hq-tile-label">
              <span aria-hidden="true">💪</span> Notre effort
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
            {formatSignedEuro(hq.change)} depuis le bilan précédent. La part de l’effort et celle des marchés ne
            peuvent pas être séparées ce mois-ci (un versement manque ou un mois n’a pas de bilan).
          </p>
        )
      )}
      <p className="muted hq-footnote">L’effort compte encore l’abondement de l’employeur.</p>
    </section>
  );
}
