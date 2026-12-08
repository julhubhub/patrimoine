// Le tableau des quêtes affiché au QG : ce qui est à faire ce mois-ci, ce trimestre et cette saison,
// avec l'XP en jeu et l'avancement. Les quêtes et leurs XP sont définies dans quests.ts ; ici on les met en forme.
// Les textes ne contiennent aucun montant : l'écran les écrit à partir de `progress` (montants masquables).
import { defaultCheckinMonth } from './checkin';
import { XP_RULES, type GameState } from './game';
import { toHousehold } from './household';
import { addMonths, type MonthKey } from './month';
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

  // XP du bilan : celle gagnée s'il est fait ; sinon le bonus « avant le 5 » seulement s'il est encore possible.
  const [year = 0, monthNumber = 1] = addMonths(month, 1).split('-').map(Number);
  const earlyStillPossible = today.getTime() < new Date(year, monthNumber - 1, XP_RULES.earlyDay + 1).getTime();
  const earned = played?.gains.filter(
    (gain) => (gain.reason === 'checkin' || gain.reason === 'early') && gain.personId === people[0],
  );
  monthQuests.push({
    id: 'checkin',
    source: 'routine',
    title: 'Faire le bilan du mois',
    personIds: people,
    xp:
      earned !== undefined
        ? earned.reduce((sum, gain) => sum + gain.xp, 0)
        : XP_RULES.checkin + (earlyStillPossible ? XP_RULES.early : 0),
    status: record !== undefined ? 'done' : 'open',
  });

  for (const player of game.players) {
    if (player.plan <= 0) {
      continue;
    }
    const result = played?.players.find((item) => item.personId === player.personId);
    monthQuests.push({
      id: `plan-${player.personId}`,
      source: 'plan',
      title: 'Tenir son plan d’épargne',
      personIds: [player.personId],
      xp: XP_RULES.savingsPerPlan,
      status: result === undefined ? 'open' : result.kept === true ? 'done' : 'missed',
      ...(result?.saved != null ? { progress: { value: result.saved, target: player.plan, kind: 'euro' as const } } : {}),
    });
  }

  if (people.length === 2) {
    monthQuests.push({
      id: 'duo',
      source: 'duo',
      title: 'Mois parfait à deux : les deux plans tenus',
      personIds: people,
      xp: QUEST_XP.duo,
      status: played === undefined ? 'open' : played.allKept ? 'done' : 'missed',
    });
  }

  const advice = adviceQuestAt(data, household, month);
  if (advice !== null) {
    const result = record === undefined ? null : adviceQuestProgress(advice, data, household, month);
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
  const recorded = new Set(data.months.map((item) => item.month));
  let remaining = 0;
  for (let next = month; next <= seasonEnd; next = addMonths(next, 1)) {
    if (!recorded.has(next)) {
      remaining += 1;
    }
  }
  const seasonQuests: QuestItem[] = [];
  for (const player of challenges.players) {
    if ((game.players.find((item) => item.personId === player.personId)?.plan ?? 0) <= 0) {
      continue;
    }
    seasonQuests.push({
      id: `season-plan-${player.personId}`,
      source: 'season',
      title: `Tenir son plan au moins ${QUEST_XP.seasonPlanMonths} mois sur 6`,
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
  seasonQuests.push({
    id: 'season-checkins',
    source: 'season',
    title: 'Faire les 6 bilans de la saison',
    personIds: people,
    xp: QUEST_XP.seasonCheckins,
    status: challenges.checkinsDoneMonth !== null ? 'done' : challenges.checkins + remaining < 6 ? 'missed' : 'open',
    progress: { value: challenges.checkins, target: 6, kind: 'count' },
  });

  return { month, monthQuests, quarter, boss, bossQuest, season, seasonQuests };
}

/** Quêtes réussies et quêtes en jeu, sur l'ensemble du tableau. */
export function boardCounts(board: QuestBoard): { done: number; total: number } {
  const all = [...board.monthQuests, ...(board.bossQuest === null ? [] : [board.bossQuest]), ...board.seasonQuests];
  return { done: all.filter((item) => item.status === 'done').length, total: all.length };
}
