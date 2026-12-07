// Analyse de Claude : la demande envoyée à Claude, construite à partir des chiffres du foyer.
// Claude ne voit que ce texte (il ne se souvient de rien et n'a pas accès à Internet) : tout y est,
// les consignes, les chiffres et la forme de la réponse. La réponse est vérifiée dans analysis.ts.
// Ne sont jamais envoyés : les adresses e-mail, les noms de banque, les identifiants des personnes.
import { budgetLines, budgetSummary } from './budget';
import { toHousehold } from './household';
import { addMonths, type MonthKey, monthOf } from './month';
import { accountRowsAt, isLocked, latestMonth, liquidityOf, netWorthSeries, previousRecordedMonth } from './networth';
import { goalProjections, type GoalStatus } from './projection';
import { ACCOUNT_TYPE_NAMES, DEFAULT_PROFILE, LIQUIDITY_LABELS, RISK_LABELS, type AnalysisTone, type AppData } from './types';

/** Un conseil calculé par l'application, déjà rédigé. */
export interface WrittenFinding {
  tone: AnalysisTone;
  title: string;
  facts: string;
}

/** La demande prête à partir, et ce qu'il faut pour vérifier la réponse. */
export interface AnalysisRequest {
  /** Mois du bilan analysé : l'avis est enregistré sous ce mois. */
  month: MonthKey;
  /** Comptes présentés à Claude : un avis sur un autre compte est écarté. */
  accountIds: ReadonlySet<string>;
  prompt: string;
}

/** Nombre de mois d'historique du patrimoine transmis (le mois du bilan compris). */
export const HISTORY_MONTHS = 13;

const TONE_NAMES: Record<AnalysisTone, string> = { act: 'à faire', watch: 'à surveiller', good: 'au vert' };

const STATUS_NAMES: Record<GoalStatus, string> = {
  reached: 'atteint',
  'on-track': 'en bonne voie',
  late: 'en retard',
  past: 'date dépassée',
};

/** Montant arrondi à l'euro : les centimes n'apportent rien à l'avis. */
function euros(amount: number): number {
  return Math.round(amount);
}

const INSTRUCTIONS = `Vous aidez un couple de jeunes actifs en France à comprendre et à faire progresser leur patrimoine. Ils débutent : écrivez en français, en vouvoyant, avec des phrases courtes et des mots simples ; expliquez en quelques mots tout terme technique.

Règles :
- C'est un avis pédagogique, pas un conseil en investissement réglementé : proposez des pistes et expliquez pourquoi ; ne citez aucune marque, aucun fonds ni aucun établissement précis.
- Vous n'avez pas accès à Internet : n'écrivez aucun taux actuel (Livret A, fonds en euros…), aucun cours ni aucune performance récente des marchés. Restez sur des principes et des ordres de grandeur généraux.
- Appuyez-vous uniquement sur les données ci-dessous ; n'inventez ni compte ni montant. Si une information manque pour juger, dites-le.
- Les conseils de l'application sont déjà calculés et affichés à côté de votre avis : ne les recopiez pas, complétez-les (priorités, nuances, liens entre eux).
- Tenez compte de l'âge, de l'attitude face au risque, de la situation, du budget et des objectifs.
- S'il y a un avis précédent, dites en une phrase ce qui a avancé depuis, ou non.`;

const FORMAT = `Répondez uniquement avec un objet JSON de cette forme :
{
  "summary": "3 à 5 phrases : l'essentiel du mois.",
  "points": [{ "title": "titre court (80 caractères au plus)", "detail": "1 à 3 phrases", "tone": "good" }],
  "verdicts": [{ "accountId": "identifiant du compte, recopié de la liste", "verdict": "keep", "reason": "1 ou 2 phrases" }],
  "actions": [{ "title": "titre court", "detail": "1 ou 2 phrases" }]
}
- "points" : 2 à 5 constats ; "tone" vaut "good" (au vert), "watch" (à surveiller) ou "act" (à faire).
- "verdicts" : un avis par compte de la liste « comptes », avec son "id" ; "verdict" vaut "keep" (à garder), "strengthen" (à renforcer), "watch" (à surveiller) ou "reduce" (à alléger).
- "actions" : 1 à 3 priorités pour le mois qui vient, de la plus importante à la moins importante.`;

/**
 * La demande d'analyse du dernier bilan, ou null s'il n'y a encore aucun bilan (rien à analyser).
 * @param findings les conseils calculés, rédigés comme à l'écran.
 */
export function buildAnalysisRequest(
  data: AppData,
  today: Date,
  findings: readonly WrittenFinding[],
): AnalysisRequest | null {
  const household = toHousehold(data);
  const month = latestMonth(household);
  if (month === null) {
    return null;
  }
  const people = data.settings?.people ?? [];
  const profile = data.settings?.profile ?? DEFAULT_PROFILE;
  const nameOf = (personId: string) => people.find((person) => person.id === personId)?.name ?? 'inconnu';
  const rows = accountRowsAt(household, month);
  const budget = budgetSummary(budgetLines(data, monthOf(today)), people);
  const firstHistoryMonth = addMonths(month, -(HISTORY_MONTHS - 1));
  const previous = data.analyses.filter((record) => record.month < month).at(-1);

  const facts = {
    mois_du_bilan: month,
    bilan_precedent: previousRecordedMonth(household, month),
    personnes: people.map((person) => ({
      prenom: person.name,
      ...(person.birthYear === undefined ? {} : { age: today.getFullYear() - person.birthYear }),
    })),
    profil: {
      attitude_face_au_risque: RISK_LABELS[profile.risk],
      epargne_de_precaution_visee_en_mois_de_depenses: profile.emergencyMonths,
      ...(profile.notes.trim() === '' ? {} : { situation_et_projets: profile.notes.trim() }),
    },
    comptes: rows.map(({ account, balance, monthChange, isStale }) => ({
      id: account.id,
      nom: account.name,
      type: ACCOUNT_TYPE_NAMES[account.type],
      titulaire: nameOf(account.ownerId),
      solde: euros(balance),
      ...(monthChange === null ? {} : { variation_depuis_le_bilan_precedent: euros(monthChange) }),
      ...(isStale ? { solde_non_mis_a_jour_ce_mois: true } : {}),
      ...(account.monthlyContribution === undefined ? {} : { versement_mensuel_prevu: euros(account.monthlyContribution) }),
      disponibilite: LIQUIDITY_LABELS[liquidityOf(account, month)],
      ...(isLocked(account, month) && account.lockedUntil !== undefined ? { bloque_jusqu_a: account.lockedUntil } : {}),
      ...(isLocked(account, month) && account.lockedUntil === undefined && account.type === 'retirement'
        ? { bloque_jusqu_a: 'la retraite' }
        : {}),
      ...(account.employerStock === true ? { actions_de_l_employeur: true } : {}),
    })),
    patrimoine_total_fin_de_mois: netWorthSeries(household)
      .filter((point) => point.month >= firstHistoryMonth)
      .map((point) => ({ mois: point.month, total: euros(point.total) })),
    budget_mensuel_prevu: {
      foyer: budgetTotals(budget.household),
      par_personne: budget.people.map(({ personId, ...totals }) => ({ prenom: nameOf(personId), ...budgetTotals(totals) })),
    },
    objectifs: goalProjections(data.goals, household, today).map((projection) => ({
      nom: projection.goal.name,
      montant_vise: euros(projection.goal.target),
      pour_fin: projection.goal.targetMonth,
      deja_reuni: euros(projection.current),
      prevu_a_la_date: euros(projection.projected),
      versement_mensuel: euros(projection.goal.monthly),
      rendement_annuel_suppose_en_pourcent: Math.round(projection.goal.annualRate * 1000) / 10,
      etat: STATUS_NAMES[projection.status],
    })),
    conseils_de_l_application: findings.map((finding) => ({
      ton: TONE_NAMES[finding.tone],
      titre: finding.title,
      constat: finding.facts,
    })),
    ...(previous === undefined
      ? {}
      : {
          avis_precedent: {
            mois: previous.month,
            resume: previous.result.summary,
            priorites: previous.result.actions.map((action) => action.title),
          },
        }),
  };

  const prompt = [
    INSTRUCTIONS,
    'Données du foyer (montants en euros, mois au format AAAA-MM) :',
    JSON.stringify(facts, null, 2),
    FORMAT,
  ].join('\n\n');
  return { month, accountIds: new Set(rows.map((row) => row.account.id)), prompt };
}

function budgetTotals(totals: { income: number; sharedExpenses: number; personalExpenses: number; savings: number; remaining: number }) {
  return {
    revenus: euros(totals.income),
    depenses: euros(totals.sharedExpenses + totals.personalExpenses),
    epargne_prevue: euros(totals.savings),
    reste_libre: euros(totals.remaining),
  };
}
