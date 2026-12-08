// Le tableau des quêtes : quêtes du mois, boss du trimestre et défis de saison.
// Toutes se vérifient avec les bilans (rien n'est stocké, rien ne se coche sur l'honneur), sauf les priorités
// de Claude, qui gardent leur bouton « Fait ». Les XP gagnées ici s'ajoutent au jeu (gameState) mois par mois.
// Décision : docs/DECISIONS.md (« Le tableau des quêtes »).
// Ce fichier n'importe de game.ts que des types : game.ts l'utilise, et l'inverse créerait une boucle.
import { adviceReport, type AdviceFinding } from './advice';
import type { GameMonth, XpGain } from './game';
import { toHousehold } from './household';
import { addMonths, monthsBetween, type MonthKey } from './month';
import { accountRowsAt, previousRecordedMonth } from './networth';
import type { AppData, Goal, Household } from './types';

/** Le barème des quêtes. */
export const QUEST_XP = {
  /** Mois parfait à deux : les deux plans tenus le même mois, pour chacun. */
  duo: 100,
  /** Quête tirée d'un conseil chiffré, réussie au bilan suivant. */
  advice: 150,
  /** Boss du trimestre vaincu (les dégâts prévus sur l'objectif), pour chacun. */
  boss: 300,
  /** Défi de saison : son plan tenu au moins 5 mois sur les 6. */
  seasonPlan: 400,
  seasonPlanMonths: 5,
  /** Défi de saison : les 6 bilans de la saison faits dans l'application, pour chacun. */
  seasonCheckins: 250,
} as const;

/** Premier mois du semestre (janvier ou juillet) : une saison. */
export function semesterStart(month: MonthKey): MonthKey {
  const [year = '0', monthNumber = '1'] = month.split('-');
  return `${year}-${Number(monthNumber) <= 6 ? '01' : '07'}`;
}

/** Premier mois du trimestre (janvier, avril, juillet ou octobre). */
export function quarterStart(month: MonthKey): MonthKey {
  const [year = '0', monthNumber = '1'] = month.split('-');
  const first = Math.floor((Number(monthNumber) - 1) / 3) * 3 + 1;
  return `${year}-${String(first).padStart(2, '0')}`;
}

function balanceOf(household: Household, month: MonthKey, accountIds: readonly string[]): number {
  return accountRowsAt(household, month)
    .filter((row) => accountIds.includes(row.account.id))
    .reduce((total, row) => total + row.balance, 0);
}

function roundUp(amount: number, step: number): number {
  return Math.ceil(amount / step) * step;
}

// ——— Quête tirée des conseils ———

export type AdviceQuestKind = 'emergency' | 'current-account' | 'pea';

/**
 * Une quête tirée du conseil le plus urgent qu'on peut vérifier au bilan suivant :
 * renforcer l'épargne de précaution, ramener un compte courant sous son seuil, ouvrir un PEA.
 */
export interface AdviceQuest {
  kind: AdviceQuestKind;
  title: string;
  /** Les personnes qui gagnent l'XP. */
  personIds: string[];
  /** Comptes suivis. */
  accountIds: string[];
  /** Solde des comptes suivis au bilan précédent. */
  baseline: number;
  /**
   * emergency : hausse visée des livrets disponibles ; current-account : solde à ne pas dépasser ;
   * pea : 0 (il suffit d'un PEA avec un solde).
   */
  target: number;
}

function questFromFinding(finding: AdviceFinding, data: AppData): AdviceQuest | null {
  const everyone = (data.settings?.people ?? []).map((person) => person.id);
  switch (finding.topic) {
    case 'emergency':
      if (finding.status !== 'below' || finding.gap <= 0) {
        return null;
      }
      // Combler le manque en 6 mois environ, 100 € au moins par mois, jamais plus que le manque.
      return {
        kind: 'emergency',
        title: 'Renforcer l’épargne de précaution',
        personIds: everyone,
        accountIds: finding.accounts.map((item) => item.account.id),
        baseline: finding.fund,
        target: Math.min(finding.gap, roundUp(Math.max(100, finding.gap / 6), 50)),
      };
    case 'current-account':
      if (finding.excess <= 0) {
        return null;
      }
      return {
        kind: 'current-account',
        title: `Placer l’argent qui dort sur le compte courant de ${finding.person.name}`,
        personIds: [finding.person.id],
        accountIds: finding.accounts.map((item) => item.account.id),
        baseline: finding.balance,
        target: finding.threshold,
      };
    case 'pea': {
      const person = finding.withoutPea[0];
      if (person === undefined) {
        return null;
      }
      return {
        kind: 'pea',
        title: `Ouvrir un PEA pour ${person.name}`,
        personIds: [person.id],
        accountIds: [],
        baseline: 0,
        target: 0,
      };
    }
    default:
      return null;
  }
}

/** La quête « conseil » d'un mois : tirée des conseils au bilan précédent ; null s'il n'y en a pas. */
export function adviceQuestAt(data: AppData, household: Household, month: MonthKey): AdviceQuest | null {
  const previous = previousRecordedMonth(household, month);
  if (previous === null) {
    return null;
  }
  const before: AppData = {
    ...data,
    months: data.months.filter((record) => record.month <= previous),
    analyses: data.analyses.filter((record) => record.month <= previous),
  };
  const [year = 0, monthNumber = 1] = month.split('-').map(Number);
  const report = adviceReport(before, new Date(year, monthNumber - 1, 15));
  for (const finding of report.findings) {
    if (finding.tone === 'good') {
      continue;
    }
    const quest = questFromFinding(finding, data);
    if (quest !== null) {
      return quest;
    }
  }
  return null;
}

/** Où en est la quête « conseil » au bilan d'un mois. */
export function adviceQuestProgress(
  quest: AdviceQuest,
  data: AppData,
  household: Household,
  month: MonthKey,
): { value: number; done: boolean } {
  switch (quest.kind) {
    case 'emergency': {
      const value = balanceOf(household, month, quest.accountIds) - quest.baseline;
      return { value, done: value >= quest.target };
    }
    case 'current-account': {
      const value = balanceOf(household, month, quest.accountIds);
      return { value, done: value <= quest.target };
    }
    case 'pea': {
      const peaIds = data.accounts
        .filter((account) => account.type === 'pea' && quest.personIds.includes(account.ownerId))
        .map((account) => account.id);
      const value = balanceOf(household, month, peaIds);
      return { value, done: value > 0 };
    }
  }
}

// ——— Boss du trimestre ———

export interface Boss {
  goal: Goal;
  quarter: MonthKey;
  /** Points de vie : ce qui reste à réunir, au dernier bilan du trimestre (ou avant). */
  hp: number;
  /** Ce qui était déjà réuni juste avant le trimestre ; null sans bilan avant le trimestre. */
  baseline: number | null;
  /** Ce qui est réuni au dernier bilan du trimestre (ou avant). */
  value: number;
  /** Dégâts visés pour le trimestre : 3 versements prévus (ou le rythme nécessaire pour tenir la date). */
  damageTarget: number;
  /** Dégâts infligés depuis le début du trimestre ; null sans bilan avant le trimestre. */
  damage: number | null;
  /** Premier bilan du trimestre où les dégâts visés sont atteints ; null si pas encore. */
  defeatedMonth: MonthKey | null;
}

/** Ce qui est réuni pour un objectif à un mois donné : ses comptes liés et l'argent mis de côté ailleurs. */
export function goalValueAt(goal: Goal, household: Household, month: MonthKey): number {
  return goal.startAmount + balanceOf(household, month, goal.accountIds);
}

/**
 * Le boss d'un trimestre : l'objectif (avec des comptes liés) dont la date est la plus proche,
 * pas encore atteint juste avant le trimestre. `upTo` limite les bilans pris en compte.
 */
export function bossOf(data: AppData, household: Household, quarter: MonthKey, upTo: MonthKey): Boss | null {
  const before = previousRecordedMonth(household, quarter);
  const candidates = data.goals
    .filter((goal) => goal.accountIds.length > 0 && goal.targetMonth >= quarter)
    .filter((goal) => before === null || goal.target > goalValueAt(goal, household, before))
    .sort((a, b) => (a.targetMonth < b.targetMonth ? -1 : a.targetMonth > b.targetMonth ? 1 : 0));
  const goal = candidates[0];
  if (goal === undefined) {
    return null;
  }
  const baseline = before === null ? null : goalValueAt(goal, household, before);
  const left = Math.max(0, goal.target - (baseline ?? 0));
  const months = Math.max(1, monthsBetween(addMonths(quarter, -1), goal.targetMonth));
  const perMonth = goal.monthly > 0 ? goal.monthly : left / months;
  const damageTarget = Math.max(10, Math.min(left, roundUp(perMonth * 3, 10)));

  const last = addMonths(quarter, 2) < upTo ? addMonths(quarter, 2) : upTo;
  const played = household.snapshots
    .map((snapshot) => snapshot.month)
    .filter((month) => month >= quarter && month <= last)
    .sort();
  let defeatedMonth: MonthKey | null = null;
  if (baseline !== null) {
    defeatedMonth = played.find((month) => goalValueAt(goal, household, month) - baseline >= damageTarget) ?? null;
  }
  const latest = played.at(-1) ?? before;
  const value = latest === null ? goal.startAmount : goalValueAt(goal, household, latest);
  return {
    goal,
    quarter,
    hp: Math.max(0, goal.target - value),
    baseline,
    value,
    damageTarget,
    damage: baseline === null ? null : value - baseline,
    defeatedMonth,
  };
}

// ——— Défis de saison ———

export interface SeasonChallenge {
  personId: string;
  /** Parties du bilan validées par la personne pendant la saison. */
  checkins: number;
  /** Mois où le défi « 6 bilans » est réussi pour elle ; null si pas encore. */
  checkinsDoneMonth: MonthKey | null;
  /** Mois de la saison où son plan est tenu. */
  keptMonths: number;
  /** Mois où le défi « plan tenu 5 mois sur 6 » est réussi ; null si pas encore. */
  planDoneMonth: MonthKey | null;
}

export interface SeasonChallenges {
  start: MonthKey;
  players: SeasonChallenge[];
}

export function seasonChallenges(months: readonly GameMonth[], personIds: readonly string[], start: MonthKey): SeasonChallenges {
  const end = addMonths(start, 5);
  const inSeason = months.filter((item) => item.month >= start && item.month <= end && item.source === 'checkin');
  const players = personIds.map((personId) => {
    let keptMonths = 0;
    let planDoneMonth: MonthKey | null = null;
    let checkins = 0;
    let checkinsDoneMonth: MonthKey | null = null;
    for (const item of inSeason) {
      const player = item.players.find((candidate) => candidate.personId === personId);
      if (player?.kept === true) {
        keptMonths += 1;
        if (keptMonths === QUEST_XP.seasonPlanMonths) {
          planDoneMonth = item.month;
        }
      }
      if (player?.done === true) {
        checkins += 1;
        if (checkins === 6) {
          checkinsDoneMonth = item.month;
        }
      }
    }
    return { personId, keptMonths, planDoneMonth, checkins, checkinsDoneMonth };
  });
  return { start, players };
}

// ——— Les XP des quêtes, mois par mois ———

/** Les XP gagnées grâce aux quêtes, rangées par mois, à partir du jeu de base (bilans, plans, séries). */
export function questGains(data: AppData, months: readonly GameMonth[]): Map<MonthKey, XpGain[]> {
  const people = (data.settings?.people ?? []).map((person) => person.id);
  const household = toHousehold(data);
  const gains = new Map<MonthKey, XpGain[]>();
  const add = (month: MonthKey, gain: XpGain) => gains.set(month, [...(gains.get(month) ?? []), gain]);
  const played = months.filter((item) => item.source === 'checkin');

  for (const item of played) {
    if (people.length === 2 && item.allKept) {
      for (const personId of people) {
        add(item.month, { personId, reason: 'duo', xp: QUEST_XP.duo });
      }
    }
    const quest = adviceQuestAt(data, household, item.month);
    if (quest !== null && adviceQuestProgress(quest, data, household, item.month).done) {
      for (const personId of quest.personIds) {
        add(item.month, { personId, reason: 'advice', xp: QUEST_XP.advice, title: quest.title });
      }
    }
  }

  const quarters = [...new Set(played.map((item) => quarterStart(item.month)))];
  for (const quarter of quarters) {
    const boss = bossOf(data, household, quarter, addMonths(quarter, 2));
    if (boss?.defeatedMonth != null && played.some((item) => item.month === boss.defeatedMonth)) {
      for (const personId of people) {
        add(boss.defeatedMonth, { personId, reason: 'boss', xp: QUEST_XP.boss, title: boss.goal.name });
      }
    }
  }

  // Une saison commencée avant le départ du jeu (le Prologue) n'a pas de défis.
  const gameStart = data.settings?.gameStart;
  const seasons = [...new Set(played.map((item) => semesterStart(item.month)))].filter(
    (start) => gameStart === undefined || start >= gameStart,
  );
  for (const start of seasons) {
    const season = seasonChallenges(months, people, start);
    for (const player of season.players) {
      if (player.planDoneMonth !== null) {
        add(player.planDoneMonth, { personId: player.personId, reason: 'season-plan', xp: QUEST_XP.seasonPlan });
      }
      if (player.checkinsDoneMonth !== null) {
        add(player.checkinsDoneMonth, {
          personId: player.personId,
          reason: 'season-checkins',
          xp: QUEST_XP.seasonCheckins,
        });
      }
    }
  }
  return gains;
}
