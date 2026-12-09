// Le tableau des quêtes affiché au QG : ce qui est à faire ce mois-ci, ce trimestre et cette saison,
// avec l'XP en jeu et l'avancement. Les quêtes et leurs XP sont définies dans quests.ts ; ici on les met en forme.
// Les textes ne contiennent aucun montant : l'écran les écrit à partir de `progress` (montants masquables).
import { defaultCheckinMonth, personDoneAt } from './checkin';
import { XP_RULES, type GameState } from './game';
import { toHousehold } from './household';
import { addMonths, type MonthKey } from './month';
import { monthDrop, noteOf } from './notes';
import {
  adviceQuestAt,
  adviceQuestProgress,
  bossOf,
  quarterStart,
  QUEST_XP,
  seasonChallenges,
  semesterStart,
  type AdviceQuestKind,
  type Boss,
} from './quests';
import type { AppData } from './types';

export type QuestStatus = 'done' | 'open' | 'missed';

export type QuestSource = 'routine' | 'plan' | 'duo' | 'advice' | 'claude' | 'bonus' | 'boss' | 'season';

export interface QuestProgress {
  value: number;
  target: number;
  /** euro : montant à atteindre ; ceiling : montant à ne pas dépasser ; count : nombre de mois. */
  kind: 'euro' | 'ceiling' | 'count';
}

export interface QuestItem {
  id: string;
  source: QuestSource;
  /** Précision pour la quête « conseil ». */
  adviceKind?: AdviceQuestKind;
  title: string;
  /** Les personnes concernées (une seule, ou tout le foyer). */
  personIds: string[];
  /** XP pour chaque personne concernée. */
  xp: number;
  status: QuestStatus;
  progress?: QuestProgress;
}

export interface QuestBoard {
  /** Le mois du bilan en jeu. */
  month: MonthKey;
  monthQuests: QuestItem[];
  quarter: MonthKey;
  boss: Boss | null;
  bossQuest: QuestItem | null;
  season: MonthKey;
  seasonQuests: QuestItem[];
}

/** Le tableau des quêtes, à partir du jeu complet (gameState). */
export function questBoard(data: AppData, game: GameState, today: Date): QuestBoard {
  const people = (data.settings?.people ?? []).map((person) => person.id);
  const household = toHousehold(data);
  const month = defaultCheckinMonth(today);
  const record = data.months.find((item) => item.month === month);
  const played = game.months.find((item) => item.month === month && item.source === 'checkin');
  const monthQuests: QuestItem[] = [];

  // Chacun sa partie du bilan. XP : celle gagnée si elle est faite ; sinon le bonus « avant le 5 » seulement
  // s'il est encore possible.
  const [year = 0, monthNumber = 1] = addMonths(month, 1).split('-').map(Number);
  const earlyStillPossible = today.getTime() < new Date(year, monthNumber - 1, XP_RULES.earlyDay + 1).getTime();
  for (const personId of people) {
    const done = personDoneAt(record, personId) !== null;
    const earned = (played?.gains ?? []).filter(
      (gain) => (gain.reason === 'checkin' || gain.reason === 'early') && gain.personId === personId,
    );
    monthQuests.push({
      id: `checkin-${personId}`,
      source: 'routine',
      title: 'Mettre à jour vos comptes',
      personIds: [personId],
      xp: done
        ? earned.reduce((sum, gain) => sum + gain.xp, 0)
        : XP_RULES.checkin + (earlyStillPossible ? XP_RULES.early : 0),
      status: done ? 'done' : 'open',
    });
  }

  for (const player of game.players) {
    if (player.plan <= 0) {
      continue;
    }
    const result = played?.players.find((item) => item.personId === player.personId);
    monthQuests.push({
      id: `plan-${player.personId}`,
      source: 'plan',
      title: 'Tenir votre plan d’épargne',
      personIds: [player.personId],
      xp: XP_RULES.savingsPerPlan,
      // Tant que sa partie du bilan n'est pas validée, le plan reste à jouer.
      status: result === undefined || !result.done ? 'open' : result.kept === true ? 'done' : 'missed',
      ...(result?.saved != null ? { progress: { value: result.saved, target: player.plan, kind: 'euro' as const } } : {}),
    });
  }

  if (people.length === 2) {
    // Manqué dès qu'une partie validée n'a pas son plan tenu ; à jouer tant qu'une partie manque.
    const players = played?.players ?? [];
    const lost = players.some((player) => player.done && player.kept !== true);
    const complete = players.length > 0 && players.every((player) => player.done);
    monthQuests.push({
      id: 'duo',
      source: 'duo',
      title: 'Mois parfait à deux : les deux plans tenus',
      personIds: people,
      xp: QUEST_XP.duo,
      status: played?.allKept === true ? 'done' : lost || complete ? 'missed' : 'open',
    });
  }

  const advice = adviceQuestAt(data, household, month);
  if (advice !== null) {
    // À jouer tant qu'une personne concernée n'a pas validé sa partie du bilan.
    const pending = advice.personIds.some((personId) => personDoneAt(record, personId) === null);
    const result = record === undefined || pending ? null : adviceQuestProgress(advice, data, household, month);
    const progress: QuestProgress | undefined =
      advice.kind === 'emergency'
        ? { value: result?.value ?? 0, target: advice.target, kind: 'euro' }
        : advice.kind === 'current-account'
          ? { value: result?.value ?? advice.baseline, target: advice.target, kind: 'ceiling' }
          : undefined;
    monthQuests.push({
      id: 'advice',
      source: 'advice',
      adviceKind: advice.kind,
      title: advice.title,
      personIds: advice.personIds,
      xp: QUEST_XP.advice,
      status: result === null ? 'open' : result.done ? 'done' : 'missed',
      ...(progress === undefined ? {} : { progress }),
    });
  }

  // Priorités du dernier avis de Claude : « Fait » rapporte de l'XP ; « Pas pour nous » les retire du tableau.
  const analysis = [...data.analyses].sort((a, b) => (a.month < b.month ? 1 : -1))[0];
  analysis?.result.actions.forEach((action, index) => {
    const response = analysis.responses?.[index] ?? null;
    if (response === 'declined') {
      return;
    }
    monthQuests.push({
      id: `claude-${index}`,
      source: 'claude',
      title: action.title,
      personIds: people,
      xp: XP_RULES.quest,
      status: response === 'done' ? 'done' : 'open',
    });
  });

  const calm = played?.gains.filter((gain) => gain.reason === 'calm') ?? [];
  monthQuests.push({
    id: 'calm',
    source: 'bonus',
    title: 'Sang-froid : ne rien retirer si la bourse baisse de 3 % ou plus',
    personIds: calm.length > 0 ? calm.map((gain) => gain.personId) : people,
    xp: XP_RULES.calm,
    status: calm.length > 0 ? 'done' : 'open',
  });

  // Baisse du mois : l'expliquer en quelques mots (seulement si le patrimoine du foyer a baissé).
  if (monthDrop(data, month) !== null) {
    const note = noteOf(data, month);
    monthQuests.push({
      id: 'note',
      source: 'bonus',
      title: 'Expliquer la baisse du mois',
      personIds: note !== undefined && people.includes(note.authorId) ? [note.authorId] : people,
      xp: XP_RULES.note,
      status: note !== undefined ? 'done' : 'open',
    });
  }

  // Boss du trimestre.
  const quarter = quarterStart(month);
  const boss = bossOf(data, household, quarter, month);
  const quarterOver = data.months.some((item) => item.month === addMonths(quarter, 2));
  const bossQuest: QuestItem | null =
    boss === null
      ? null
      : {
          id: 'boss',
          source: 'boss',
          title: boss.goal.name,
          personIds: people,
          xp: QUEST_XP.boss,
          status: boss.defeatedMonth !== null ? 'done' : quarterOver || boss.baseline === null ? 'missed' : 'open',
          progress: { value: Math.max(0, boss.damage ?? 0), target: boss.damageTarget, kind: 'euro' },
        };

  // Défis de saison.
  const season = semesterStart(month);
  const challenges = seasonChallenges(game.months, people, season);
  const seasonEnd = addMonths(season, 5);
  // Mois encore jouables pour une personne : ceux de la saison où sa partie du bilan n'est pas encore faite.
  const remainingFor = (personId: string) => {
    let count = 0;
    for (let next = month; next <= seasonEnd; next = addMonths(next, 1)) {
      if (personDoneAt(data.months.find((item) => item.month === next), personId) === null) {
        count += 1;
      }
    }
    return count;
  };
  const seasonQuests: QuestItem[] = [];
  // Pendant le Prologue (départ du jeu en cours de semestre), pas de défis de saison : ils commencent à la Saison 1.
  const gameStart = data.settings?.gameStart;
  const prologue = gameStart !== undefined && season < gameStart;
  for (const player of prologue ? [] : challenges.players) {
    const remaining = remainingFor(player.personId);
    seasonQuests.push({
      id: `season-checkins-${player.personId}`,
      source: 'season',
      title: 'Faire vos 6 bilans de la saison',
      personIds: [player.personId],
      xp: QUEST_XP.seasonCheckins,
      status:
        player.checkinsDoneMonth !== null ? 'done' : player.checkins + remaining < 6 ? 'missed' : 'open',
      progress: { value: player.checkins, target: 6, kind: 'count' },
    });
    if ((game.players.find((item) => item.personId === player.personId)?.plan ?? 0) <= 0) {
      continue;
    }
    seasonQuests.push({
      id: `season-plan-${player.personId}`,
      source: 'season',
      title: `Tenir votre plan au moins ${QUEST_XP.seasonPlanMonths} mois sur 6`,
      personIds: [player.personId],
      xp: QUEST_XP.seasonPlan,
      status:
        player.planDoneMonth !== null
          ? 'done'
          : player.keptMonths + remaining < QUEST_XP.seasonPlanMonths
            ? 'missed'
            : 'open',
      progress: { value: player.keptMonths, target: QUEST_XP.seasonPlanMonths, kind: 'count' },
    });
  }

  return { month, monthQuests, quarter, boss, bossQuest, season, seasonQuests };
}

/** Quêtes réussies et quêtes en jeu, sur l'ensemble du tableau. */
export function boardCounts(board: QuestBoard): { done: number; total: number } {
  const all = [...board.monthQuests, ...(board.bossQuest === null ? [] : [board.bossQuest]), ...board.seasonQuests];
  return { done: all.filter((item) => item.status === 'done').length, total: all.length };
}

/** Le tableau vu depuis l'espace d'une personne : ses quêtes et celles du foyer (le boss reste commun). */
export function boardFor(board: QuestBoard, personId: string): QuestBoard {
  const mine = (item: QuestItem) => item.personIds.includes(personId);
  return {
    ...board,
    monthQuests: board.monthQuests.filter(mine),
    seasonQuests: board.seasonQuests.filter(mine),
  };
}
