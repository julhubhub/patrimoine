// Le jeu à deux : XP, niveaux et séries, calculés à partir des bilans déjà enregistrés.
// Règle d'or : on gagne de l'XP pour ses efforts (bilan fait, plan d'épargne tenu, sang-froid, conseils suivis),
// jamais parce que la bourse monte. Aucun point négatif. Rien n'est stocké : tout se recalcule, donc l'historique
// compte dès le premier jour et personne ne peut tricher. Décision : docs/DECISIONS.md (« Saison 1 »).
// Avec un départ du jeu (settings.gameStart), seuls les bilans à partir de ce mois rapportent de l'XP :
// tout le monde repart du niveau 1, sans rien effacer (« Repartir au niveau 1 »).
import { budgetLines, budgetSummary } from './budget';
import { monthBreakdown, personDoneAt } from './checkin';
import { toHousehold } from './household';
import { addMonths, type MonthKey } from './month';
import { accountRowsAt, latestMonth } from './networth';
import { questGains } from './quests';
import { isInvestedType, type AppData, type MonthRecord, type Person } from './types';
import { monthDrop, noteOf } from './notes';
import { CAP_XP, capCounts, capReached, yearCapOf } from './yearCap';

/** Le barème. */
export const XP_RULES = {
  /** Bilan du mois fait (saisi dans l'application). */
  checkin: 100,
  /** Bonus si le bilan est enregistré au plus tard le 5 du mois suivant. */
  early: 50,
  earlyDay: 5,
  /** Mois repris de l'Excel : l'historique compte, mais moins. */
  imported: 50,
  /** XP pour 100 % de son plan d'épargne ; le pourcentage est plafonné à 150 %. */
  savingsPerPlan: 200,
  savingsCap: 1.5,
  /** Sans plan d'épargne : 1 XP par 10 € mis de côté, 300 au plus. */
  eurosPerXp: 10,
  noPlanCap: 300,
  /** Le plan est « tenu » à partir de 90 % de l'épargne prévue. */
  keptRatio: 0.9,
  /** Série : 25 XP par mois de série (à partir de 2 mois), 250 au plus. */
  streakStep: 25,
  streakCap: 250,
  /** Sang-froid : placements en baisse de 3 % ou plus sur le mois, sans retirer d'argent. */
  calmDrop: -0.03,
  calmMinInvested: 500,
  calm: 150,
  /** Priorité de Claude marquée « Fait » : pour chacun. */
  quest: 200,
  /** Baisse du mois expliquée : pour la personne qui a écrit l'explication. */
  note: 200,
} as const;

export type XpReason =
  | 'checkin'
  | 'early'
  | 'imported'
  | 'savings'
  | 'streak'
  | 'calm'
  | 'quest'
  // Tableau des quêtes (src/domain/quests.ts)
  | 'duo'
  | 'advice'
  | 'boss'
  | 'season-plan'
  | 'season-checkins'
  // Cap de l'année tenu (src/domain/yearCap.ts)
  | 'cap'
  // Baisse du mois expliquée (src/domain/notes.ts)
  | 'note';

/** Un gain d'XP, avec de quoi l'expliquer. */
export interface XpGain {
  personId: string;
  reason: XpReason;
  xp: number;
  /** Part du plan d'épargne atteinte (savings). */
  ratio?: number;
  /** Euros mis de côté sans plan (savings). */
  saved?: number;
  /** Longueur de la série (streak). */
  streak?: number;
  /** Baisse des placements, en part (calm). */
  drop?: number;
  /** Titre de la priorité de Claude (quest), de la quête « conseil » (advice) ou nom de l'objectif (boss). */
  title?: string;
}

/** Ce qu'une personne a fait un mois donné. */
export interface PlayerMonth {
  personId: string;
  xp: number;
  /** Épargne réelle rapportée à son plan ; null si inconnue ou sans plan. */
  ratio: number | null;
  /** Argent mis de côté ce mois-ci ; null si on ne peut pas le séparer de l'effet des marchés. */
  saved: number | null;
  /** Plan tenu (≥ 90 %) ; null si on ne sait pas. */
  kept: boolean | null;
  streak: number;
  /** Vrai si la personne a validé sa partie du bilan (faux pour un mois repris de l'Excel). */
  done: boolean;
}

/** Un mois du jeu : la « carte du mois ». */
export interface GameMonth {
  month: MonthKey;
  source: MonthRecord['source'];
  players: PlayerMonth[];
  gains: XpGain[];
  /** Les deux plans tenus (ou celui de la seule personne). */
  allKept: boolean;
}

export interface Player {
  personId: string;
  xp: number;
  level: number;
  /** XP du début du niveau actuel et du suivant. */
  levelStart: number;
  nextLevel: number;
  streak: number;
  bestStreak: number;
  /** Épargne prévue par mois (plan), en euros. */
  plan: number;
}

export interface GameState {
  months: GameMonth[];
  players: Player[];
}

/** XP totale pour atteindre un niveau : 250 × (1 + 2 + … + (niveau − 1)). Niveau 2 à 250, 3 à 750, 4 à 1 500… */
export function xpForLevel(level: number): number {
  return (250 * (level - 1) * level) / 2;
}

export function levelOf(xp: number): { level: number; start: number; next: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) {
    level += 1;
  }
  return { level, start: xpForLevel(level), next: xpForLevel(level + 1) };
}

/** Épargne prévue par mois de chaque personne, d'après le budget (une seule source : budgetLines). */
export function plansByPerson(data: AppData, month: MonthKey): Map<string, number> {
  const people = data.settings?.people ?? [];
  const summary = budgetSummary(budgetLines(data, month), people);
  return new Map(summary.people.map((person) => [person.personId, person.savings]));
}

/** Vrai si la partie du bilan a été validée (date ISO `savedAt`) au plus tard le 5 du mois suivant. */
function isEarly(month: MonthKey, savedAt: string): boolean {
  const saved = new Date(savedAt);
  if (Number.isNaN(saved.getTime())) {
    return false;
  }
  const deadline = addMonths(month, 1);
  const [year = 0, monthNumber = 1] = deadline.split('-').map(Number);
  return saved.getTime() < new Date(year, monthNumber - 1, XP_RULES.earlyDay + 1).getTime();
}

function savingsGain(personId: string, saved: number, plan: number): XpGain | null {
  if (plan > 0) {
    const ratio = saved / plan;
    const xp = Math.round(XP_RULES.savingsPerPlan * Math.min(Math.max(ratio, 0), XP_RULES.savingsCap));
    return xp > 0 ? { personId, reason: 'savings', xp, ratio } : null;
  }
  const xp = Math.min(XP_RULES.noPlanCap, Math.floor(Math.max(saved, 0) / XP_RULES.eurosPerXp));
  return xp > 0 ? { personId, reason: 'savings', xp, saved } : null;
}

/** Le jeu, recalculé à partir des bilans, du budget et des réponses aux priorités de Claude. */
export function gameState(data: AppData): GameState {
  const people: readonly Person[] = data.settings?.people ?? [];
  const months = [...data.months].sort((a, b) => (a.month < b.month ? -1 : 1));
  const latest = latestMonth(toHousehold(data));
  const plans = latest === null ? new Map<string, number>() : plansByPerson(data, latest);
  const streaks = new Map(people.map((person) => [person.id, 0]));
  const best = new Map(people.map((person) => [person.id, 0]));
  const totals = new Map(people.map((person) => [person.id, 0]));
  const result: GameMonth[] = [];
  let previous: MonthKey | null = null;
  const gameStart = data.settings?.gameStart;

  for (const record of months) {
    // Avant le départ du jeu : les bilans servent encore aux calculs (épargne du mois suivant), sans XP.
    if (gameStart !== undefined && record.month < gameStart) {
      continue;
    }
    const gains: XpGain[] = [];
    const players: PlayerMonth[] = [];
    const consecutive = previous !== null && addMonths(previous, 1) === record.month;
    for (const person of people) {
      const accounts = data.accounts.filter((account) => account.ownerId === person.id);
      const plan = plans.get(person.id) ?? 0;
      let saved: number | null = null;
      let ratio: number | null = null;
      let kept: boolean | null = null;
      // Chacun gagne l'XP du bilan pour sa partie : sans elle, rien ce mois-ci (et sa série s'arrête).
      const doneAt = personDoneAt(record, person.id);

      if (record.source === 'import') {
        gains.push({ personId: person.id, reason: 'imported', xp: XP_RULES.imported });
      } else if (doneAt !== null) {
        gains.push({ personId: person.id, reason: 'checkin', xp: XP_RULES.checkin });
        if (isEarly(record.month, doneAt)) {
          gains.push({ personId: person.id, reason: 'early', xp: XP_RULES.early });
        }
        const breakdown = monthBreakdown(accounts, months, record.month);
        saved = breakdown.saved;
        if (saved !== null) {
          const gain = savingsGain(person.id, saved, plan);
          if (gain !== null) {
            gains.push(gain);
          }
          if (plan > 0) {
            ratio = saved / plan;
            kept = ratio >= XP_RULES.keptRatio;
          }
          // Sang-froid : les placements baissent nettement et on ne retire rien.
          if (breakdown.market !== null && breakdown.since !== null && saved >= 0) {
            const household = toHousehold({ settings: null, accounts, months });
            const invested = accountRowsAt(household, breakdown.since)
              .filter((row) => isInvestedType(row.account.type))
              .reduce((total, row) => total + row.balance, 0);
            const drop = invested > 0 ? breakdown.market / invested : 0;
            if (invested >= XP_RULES.calmMinInvested && drop <= XP_RULES.calmDrop) {
              gains.push({ personId: person.id, reason: 'calm', xp: XP_RULES.calm, drop });
            }
          }
        }
      }

      // Série de plans tenus, mois après mois sans trou ; une série cassée ne fait rien perdre.
      const streak = kept === true ? (consecutive ? (streaks.get(person.id) ?? 0) : 0) + 1 : 0;
      streaks.set(person.id, streak);
      best.set(person.id, Math.max(best.get(person.id) ?? 0, streak));
      if (streak >= 2) {
        gains.push({
          personId: person.id,
          reason: 'streak',
          xp: Math.min(XP_RULES.streakCap, XP_RULES.streakStep * streak),
          streak,
        });
      }
      // Cap de l'année : tenu au bilan de décembre, si l'année entière est dans le jeu.
      const year = Number(record.month.slice(0, 4));
      if (record.month.endsWith('-12') && doneAt !== null && record.source !== 'import' && capCounts(gameStart, year)) {
        if (capReached(yearCapOf(data, person.id, year, plan))) {
          gains.push({ personId: person.id, reason: 'cap', xp: CAP_XP });
        }
      }
      players.push({ personId: person.id, xp: 0, ratio, saved, kept, streak, done: doneAt !== null });
    }

    // Priorités de Claude marquées « Fait » : comptées pour le mois de l'avis, pour chacun.
    const analysis = data.analyses.find((item) => item.month === record.month);
    analysis?.result.actions.forEach((action, index) => {
      if (analysis.responses?.[index] === 'done') {
        for (const person of people) {
          gains.push({ personId: person.id, reason: 'quest', xp: XP_RULES.quest, title: action.title });
        }
      }
    });

    // Baisse expliquée : pour la personne qui a écrit l'explication, si le patrimoine a bien baissé ce mois-là.
    const note = noteOf(data, record.month);
    if (note !== undefined && people.some((person) => person.id === note.authorId) && monthDrop(data, record.month) !== null) {
      gains.push({ personId: note.authorId, reason: 'note', xp: XP_RULES.note });
    }

    const known = players.filter((player) => player.kept !== null);
    result.push({
      month: record.month,
      source: record.source,
      players,
      gains,
      allKept: known.length > 0 && known.length === players.length && known.every((player) => player.kept === true),
    });
    previous = record.month;
  }

  // Les quêtes (mois parfait à deux, conseils suivis, boss, défis de saison) s'ajoutent, puis on fait les comptes.
  const bonus = questGains(data, result);
  for (const item of result) {
    item.gains.push(...(bonus.get(item.month) ?? []));
    for (const player of item.players) {
      player.xp = item.gains
        .filter((gain) => gain.personId === player.personId)
        .reduce((sum, gain) => sum + gain.xp, 0);
      totals.set(player.personId, (totals.get(player.personId) ?? 0) + player.xp);
    }
  }

  return {
    months: result,
    players: people.map((person) => {
      const xp = totals.get(person.id) ?? 0;
      const { level, start, next } = levelOf(xp);
      return {
        personId: person.id,
        xp,
        level,
        levelStart: start,
        nextLevel: next,
        streak: streaks.get(person.id) ?? 0,
        bestStreak: best.get(person.id) ?? 0,
        plan: plans.get(person.id) ?? 0,
      };
    }),
  };
}

/** Fixer (mois) ou retirer (null) le départ du jeu : les réglages à enregistrer. */
export function withGameStart<T extends { gameStart?: MonthKey }>(settings: T, month: MonthKey | null): T {
  const next = { ...settings };
  if (month === null) {
    delete next.gameStart;
  } else {
    next.gameStart = month;
  }
  return next;
}

/** Le niveau de chacun avant un mois donné (pour l'animation « niveau gagné »). */
export function levelsBefore(state: GameState, month: MonthKey): Map<string, number> {
  const xp = new Map<string, number>();
  for (const item of state.months) {
    if (item.month >= month) {
      break;
    }
    for (const player of item.players) {
      xp.set(player.personId, (xp.get(player.personId) ?? 0) + player.xp);
    }
  }
  return new Map([...xp].map(([personId, total]) => [personId, levelOf(total).level]));
}
