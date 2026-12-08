// Phrases des conseils calculés : le constat chiffré, pourquoi c'est important et une piste d'action.
// Les règles et leurs seuils sont dans src/domain/advice.ts ; ce fichier les écrit en français.
import type { Page } from '../../app/routes';
import {
  ADVICE_THRESHOLDS,
  type AccountAmount,
  type AdviceFinding,
  type BudgetFinding,
  type CryptoFinding,
  type CurrentAccountFinding,
  type EmergencyFinding,
  type EmployerStockFinding,
  type GoalHorizonFinding,
  type GoalsFinding,
  type MissingInfo,
  type PeaFinding,
  type SavingsTrendFinding,
} from '../../domain/advice';
import { formatEuro, formatShare } from '../../domain/money';
import { formatDuration, formatMonthLong, formatMonthName } from '../../domain/month';
import type { GoalAccount, GoalProjection } from '../../domain/projection';
import { joinNames, ofName, quote } from '../../domain/text';
import { RISK_LABELS, type AnalysisTone, type Person, type Profile } from '../../domain/types';

export interface AdviceLink {
  page: Page;
  label: string;
}

/** Un conseil prêt à afficher. */
export interface AdviceCard {
  key: string;
  tone: AnalysisTone;
  title: string;
  /** Le constat, chiffré. */
  facts: string;
  /** Pourquoi c'est important. */
  why: string;
  /** Piste d'action ; null quand il n'y a rien à faire. */
  action: string | null;
  link: AdviceLink | null;
}

/** Une information à compléter, avec le lien vers l'écran où la saisir. */
export interface MissingCard {
  key: string;
  text: string;
  link: AdviceLink;
}

export const TONE_LABELS: Record<AnalysisTone, string> = {
  act: 'À faire',
  watch: 'À surveiller',
  good: 'Au vert',
};

const BUDGET_LINK: AdviceLink = { page: 'budget', label: 'Ouvrir le budget' };
const SETTINGS_LINK: AdviceLink = { page: 'reglages', label: 'Ouvrir les Réglages' };
const GOALS_LINK: AdviceLink = { page: 'objectifs', label: 'Ouvrir les objectifs' };

const LIVRET_WHY =
  'Un livret est sans risque et disponible, mais il rapporte peu, à peu près l’inflation : sur 10 ou 20 ans, l’argent qui y reste garde tout juste son pouvoir d’achat.';

const decimalFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** « 4 mois », « 10,3 mois » (« mois » est invariable). */
function formatMonths(count: number): string {
  return `${decimalFormatter.format(count)} mois`;
}

function nameOf(people: readonly Person[], personId: string): string {
  return people.find((person) => person.id === personId)?.name ?? '?';
}

/** « (Alex : 10 000 €, Sam : 5 500 €) » quand l'argent appartient à plusieurs personnes, dans l'ordre du foyer. */
function byOwner(accounts: readonly AccountAmount[], people: readonly Person[]): string {
  const totals = new Map<string, number>();
  for (const { account, balance } of accounts) {
    totals.set(account.ownerId, (totals.get(account.ownerId) ?? 0) + balance);
  }
  if (totals.size < 2) {
    return '';
  }
  const rank = (ownerId: string) => {
    const index = people.findIndex((person) => person.id === ownerId);
    return index === -1 ? people.length : index;
  };
  const parts = [...totals]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([ownerId, total]) => `${nameOf(people, ownerId)} : ${formatEuro(total)}`);
  return ` (${parts.join(', ')})`;
}

const EMERGENCY_WHY =
  'C’est la base : de l’argent disponible tout de suite et sans risque, pour faire face à une panne, une perte d’emploi ou un imprévu sans devoir vendre un placement au mauvais moment.';

function emergencyCard(finding: EmergencyFinding, people: readonly Person[]): AdviceCard {
  const fund = `Vos livrets disponibles totalisent ${formatEuro(finding.fund)}${byOwner(finding.accounts, people)}, soit ${formatMonths(finding.coveredMonths)} de dépenses`;
  const goal = `objectif de ${formatMonths(finding.targetMonths)} (${formatEuro(finding.target)})`;
  const base = { key: 'emergency', tone: finding.tone, link: null };
  switch (finding.status) {
    case 'below':
      return {
        ...base,
        title: 'Compléter l’épargne de précaution',
        facts: `${fund}, pour un ${goal}. Il manque ${formatEuro(finding.gap)}.`,
        why: EMERGENCY_WHY,
        action: 'Versez en priorité sur les livrets (Livret A, LDDS) jusqu’à l’objectif, avant d’investir davantage.',
      };
    case 'reached':
      return {
        ...base,
        title: 'Épargne de précaution en place',
        facts: `${fund}, pour un ${goal}.`,
        why: EMERGENCY_WHY,
        action: 'Gardez ce niveau, et relevez-le si vos dépenses augmentent.',
      };
    case 'surplus':
      return {
        ...base,
        title: 'Des livrets au-delà de la précaution',
        facts: `${fund} : ${formatEuro(finding.gap)} de plus que votre ${goal}.`,
        why: LIVRET_WHY,
        action: `Gardez ${formatEuro(finding.target)} sur les livrets. Le reste peut être placé pour le long terme, petit à petit : par exemple ${formatEuro(finding.suggestedMonthly ?? 0)} par mois pendant un an. Seulement l’argent dont vous n’aurez pas besoin avant 5 ans : celui d’un projet plus proche (achat immobilier, voiture, travaux…) reste sur des livrets.`,
      };
  }
}

const COMPOUND_WHY =
  'Épargner tôt et régulièrement laisse aux intérêts composés (les gains qui rapportent à leur tour des gains) le temps de travailler.';
const SAVINGS_BENCHMARK = `${Math.round(ADVICE_THRESHOLDS.lowSavingsRate * 100)} à 20 %`;

function budgetCard(finding: BudgetFinding): AdviceCard {
  const planned = `Vous prévoyez d’épargner ${formatEuro(finding.savings)} par mois, soit ${formatShare(finding.savingsRate)} de vos revenus`;
  const base = { key: 'budget', tone: finding.tone };
  switch (finding.status) {
    case 'over':
      return {
        ...base,
        title: 'Le budget dépasse vos revenus',
        facts: `Chaque mois, les dépenses (${formatEuro(finding.expenses)}) et l’épargne prévue (${formatEuro(finding.savings)}) dépassent vos revenus (${formatEuro(finding.income)}) de ${formatEuro(-finding.remaining)}.`,
        why: 'Un budget en déficit se paie en puisant dans l’épargne déjà constituée.',
        action: 'Revoyez les plus grosses dépenses, ou réduisez l’épargne prévue pour qu’elle reste tenable.',
        link: BUDGET_LINK,
      };
    case 'low':
      return {
        ...base,
        title: 'Une épargne prévue faible',
        facts: `${planned}. Repère courant : ${SAVINGS_BENCHMARK}.`,
        why: COMPOUND_WHY,
        action: `${finding.remaining > 0 ? `Il reste ${formatEuro(finding.remaining)} par mois sans destination prévue : programmez` : 'Programmez'} un virement automatique vers l’épargne le jour de la paie, même modeste.`,
        link: BUDGET_LINK,
      };
    case 'good':
      return {
        ...base,
        title: 'Un bon taux d’épargne',
        facts: `${planned} (repère courant : ${SAVINGS_BENCHMARK}).`,
        why: COMPOUND_WHY,
        action:
          finding.remaining > 0
            ? `Il reste aussi ${formatEuro(finding.remaining)} par mois sans destination prévue : si une partie n’est pas dépensée, programmez son virement vers l’épargne le jour de la paie.`
            : null,
        link: null,
      };
  }
}

function trendCard(finding: SavingsTrendFinding): AdviceCard {
  const detail = finding.months.map((item) => `${formatMonthName(item.month)} : ${formatEuro(item.saved)}`).join(', ');
  const count = finding.months.length;
  const base = { key: 'savings-trend', tone: finding.tone };
  if (finding.status === 'negative') {
    return {
      ...base,
      title: 'Votre épargne diminue',
      facts: `Sur les ${count} derniers bilans, vos comptes ont baissé de ${formatEuro(-finding.average)} par mois en moyenne, hors effet des marchés (${detail}).`,
      why: 'Hors gains et pertes des placements, vos dépenses ont dépassé vos revenus : la différence a été prise sur l’épargne.',
      action: 'Vérifiez si un achat exceptionnel l’explique ; sinon, comparez le budget à un mois de relevés bancaires.',
      link: BUDGET_LINK,
    };
  }
  const facts = `Sur les ${count} derniers bilans, vous avez mis de côté ${formatEuro(finding.average)} par mois en moyenne (${detail}), pour ${formatEuro(finding.planned)} d’épargne prévue au budget.`;
  if (finding.status === 'below') {
    return {
      ...base,
      title: 'Moins d’épargne que prévu',
      facts,
      why: 'L’écart vient souvent de dépenses absentes du budget : loisirs, achats ponctuels, cadeaux…',
      action: 'Comparez le budget à un mois de relevés bancaires : ajoutez les dépenses oubliées, ou ajustez l’épargne prévue.',
      link: BUDGET_LINK,
    };
  }
  return {
    ...base,
    title: 'Votre épargne réelle suit le budget',
    facts,
    why: 'L’argent mis de côté mesure ce que vos comptes ont vraiment gagné chaque mois, sans compter les gains ou pertes des marchés.',
    action: null,
    link: null,
  };
}

const GOALS_WHY =
  'La projection part du dernier bilan et suppose que les versements prévus continuent, avec le rendement choisi pour chaque objectif : une hypothèse, jamais une garantie. Un retard n’a rien de grave : c’est le signal pour ajuster le versement, la date ou le montant.';

function behindFacts({ goal, status, current, projected }: GoalProjection): string {
  if (status === 'past') {
    return `${quote(goal.name)} : ${formatEuro(current)} réunis sur ${formatEuro(goal.target)}, et la date visée (${formatMonthLong(goal.targetMonth)}) est passée.`;
  }
  return `${quote(goal.name)} : ${formatEuro(projected)} prévus fin ${formatMonthLong(goal.targetMonth)}, pour ${formatEuro(goal.target)} visés.`;
}

function behindAction({ goal, status, requiredMonthly, reachMonth }: GoalProjection): string {
  const reach = reachMonth === null ? null : formatMonthLong(reachMonth);
  if (status === 'past') {
    return reach === null
      ? `${quote(goal.name)} : choisissez une nouvelle date ou un autre montant.`
      : `${quote(goal.name)} : choisissez une nouvelle date (au rythme prévu, le montant serait réuni en ${reach}).`;
  }
  const instead = goal.monthly > 0 ? ` au lieu de ${formatEuro(goal.monthly)}` : '';
  const other = reach === null ? 'ou revoyez le montant visé' : `ou repoussez la date à ${reach}`;
  return `${quote(goal.name)} : versez ${formatEuro(requiredMonthly ?? 0)} par mois${instead}, ${other}.`;
}

/** Un objectif atteint qui reçoit encore un versement : ce versement peut aller vers un autre objectif. */
function redirectText(fine: readonly GoalProjection[]): string | null {
  const done = fine.filter((item) => item.status === 'reached' && item.goal.monthly > 0);
  const [first] = done;
  if (first === undefined) {
    return null;
  }
  if (done.length === 1) {
    return `L’objectif ${quote(first.goal.name)} est déjà atteint : ses ${formatEuro(first.goal.monthly)} par mois peuvent aller vers un autre objectif.`;
  }
  const total = done.reduce((sum, item) => sum + item.goal.monthly, 0);
  return `Les objectifs ${joinNames(done.map((item) => quote(item.goal.name)))} sont déjà atteints : leurs versements (${formatEuro(total)} par mois) peuvent aller vers d’autres objectifs.`;
}

function goalsCard({ tone, behind, fine }: GoalsFinding): AdviceCard {
  const redirect = redirectText(fine);
  const base = { key: 'goals', tone, why: GOALS_WHY, link: GOALS_LINK };
  const [first] = behind;
  if (first === undefined) {
    const reached = fine.filter((item) => item.status === 'reached').length;
    const onTrack = fine.length - reached;
    const [only] = fine;
    if (fine.length === 1 && only !== undefined) {
      return {
        ...base,
        title: reached === 1 ? 'Objectif atteint' : 'Objectif en bonne voie',
        facts:
          reached === 1
            ? `${quote(only.goal.name)} : le montant visé (${formatEuro(only.goal.target)}) est déjà réuni.`
            : `${quote(only.goal.name)} : ${formatEuro(only.projected)} prévus fin ${formatMonthLong(only.goal.targetMonth)}, pour ${formatEuro(only.goal.target)} visés.`,
        action: redirect,
      };
    }
    const parts = [
      ...(reached > 0 ? [`${reached} atteint${reached > 1 ? 's' : ''}`] : []),
      ...(onTrack > 0 ? [`${onTrack} en bonne voie au rythme prévu`] : []),
    ];
    return {
      ...base,
      title: onTrack === 0 ? 'Objectifs atteints' : 'Objectifs en bonne voie',
      facts: `${fine.length} objectifs : ${parts.join(', ')}.`,
      action: redirect,
    };
  }
  let title = behind.every((item) => item.status === 'late')
    ? `${behind.length} objectifs en retard`
    : `${behind.length} objectifs à revoir`;
  if (behind.length === 1) {
    title = first.status === 'past' ? `${quote(first.goal.name)} : date dépassée` : `${quote(first.goal.name)} en retard`;
  }
  return {
    ...base,
    title,
    facts: behind.map(behindFacts).join(' '),
    action: [...behind.map(behindAction), ...(redirect === null ? [] : [redirect])].join(' '),
  };
}

/** « PEA (Sam) : 2 000 € », et la date de déblocage pour un compte bloqué. */
function goalAccountText({ account, balance }: GoalAccount, people: readonly Person[], withLock: boolean): string {
  const text = `${account.name} (${nameOf(people, account.ownerId)}) : ${formatEuro(balance)}`;
  if (!withLock) {
    return text;
  }
  return account.lockedUntil === undefined
    ? `${text}, bloqués jusqu’à la retraite`
    : `${text}, bloqués jusqu’en ${formatMonthLong(account.lockedUntil.slice(0, 7))}`;
}

function goalHorizonCard(finding: GoalHorizonFinding, people: readonly Person[]): AdviceCard {
  const { goal } = finding.projection;
  const name = quote(goal.name);
  const locked = finding.issue === 'locked';
  const list = finding.accounts.map((item) => goalAccountText(item, people, locked)).join(locked ? ' ; ' : ', ');
  const base = { key: `goal-horizon-${goal.id}`, tone: finding.tone, link: GOALS_LINK };
  switch (finding.issue) {
    case 'locked':
      return {
        ...base,
        title: `${name} : de l’argent encore bloqué à la date`,
        facts: `${name} est prévu fin ${formatMonthLong(goal.targetMonth)}, mais une partie de son argent sera encore bloquée : ${list}.`,
        why: 'L’épargne salariale et l’épargne retraite sont bloquées plusieurs années. Selon le plan, certains événements permettent de débloquer l’argent plus tôt (l’achat de la résidence principale, par exemple) : renseignez-vous auprès du gestionnaire.',
        action: 'Si ce projet ne permet pas de débloquer l’argent, retirez ce compte de l’objectif ou repoussez la date.',
      };
    case 'market-short': {
      const peaRule = finding.accounts.some((item) => item.account.type === 'pea')
        ? ' En principe, un retrait d’un PEA avant ses 5 ans entraîne aussi sa clôture.'
        : '';
      return {
        ...base,
        title: `${name} : de la bourse pour un projet proche`,
        facts: `${name} est prévu dans ${formatDuration(finding.horizon)}, et une partie de son argent suit la bourse : ${list}.`,
        why: `La bourse peut perdre 30 % ou plus certaines années, et il faut souvent plusieurs années pour s’en remettre : à moins de ${formatDuration(ADVICE_THRESHOLDS.goalShortHorizon)} de la date, une baisse risque de ne pas avoir le temps de se rattraper.${peaRule}`,
        action:
          'Orientez les prochains versements de cet objectif vers un livret ou le fonds en euros d’une assurance-vie, et sécurisez petit à petit la part en bourse à l’approche de la date.',
      };
    }
    case 'safe-long':
      return {
        ...base,
        title: `${name} : un projet lointain placé sans risque`,
        facts: `${name} est prévu dans ${formatDuration(finding.horizon)}, et son argent est placé sans risque : ${list}.`,
        why: LIVRET_WHY,
        // La dernière phrase évite un mauvais conseil si l'objectif est l'épargne de précaution elle-même.
        action: `Pour la part dont vous n’aurez pas besoin avant ${formatDuration(ADVICE_THRESHOLDS.goalLongHorizon)}, un placement diversifié (un ETF « monde » dans un PEA, par exemple) a plus de chances de faire mieux sur la durée, avec des baisses passagères et sans garantie. L’épargne de précaution, elle, reste sur des livrets : elle doit rester disponible à tout moment.`,
      };
  }
}

function currentAccountCard(finding: CurrentAccountFinding): AdviceCard {
  const accounts = finding.accounts.length > 1 ? 'les comptes courants' : 'le compte courant';
  return {
    key: `current-account-${finding.person.id}`,
    tone: finding.tone,
    title: `De l’argent qui dort sur ${accounts} ${ofName(finding.person.name)}`,
    facts: `${formatEuro(finding.balance)} en fin de mois : ${formatEuro(finding.excess)} de plus qu’un mois de revenus et un mois de dépenses (${formatEuro(finding.threshold)}).`,
    why: 'Un compte courant ne rapporte rien. Au-delà de ce coussin, l’argent rapporterait sur un livret tout en restant disponible.',
    action: `Virez environ ${formatEuro(finding.excess)} vers un livret, ou vers vos placements si l’épargne de précaution est déjà complète.`,
    link: null,
  };
}

const PEA_TAX =
  'Après 5 ans, les gains d’un PEA ne paient plus d’impôt sur le revenu (seuls les prélèvements sociaux restent dus).';

/** L'horizon de placement d'après l'âge : « À moins de 30 ans… » (rien au-delà de 50 ans, ou sans âge connu). */
function horizon(maxAge: number | null): string {
  if (maxAge === null || maxAge >= 50) {
    return '';
  }
  const bracket = Math.floor(maxAge / 10) * 10 + 10;
  return ` À moins de ${bracket} ans, votre horizon de placement se compte en décennies : sur 15 ans et plus, les actions mondiales ont historiquement rapporté bien plus que les livrets, malgré de fortes baisses passagères (sans garantie pour l’avenir).`;
}

function peaCard(finding: PeaFinding): AdviceCard {
  const base = { key: 'pea', tone: finding.tone, link: null };
  if (finding.withoutPea.length === 0) {
    const detail = finding.holders
      .map(
        (holder) =>
          `${holder.person.name} : ${formatEuro(holder.balance)}${holder.monthly > 0 ? `, ${formatEuro(holder.monthly)} par mois prévus` : ''}`,
      )
      .join(' ; ');
    return {
      ...base,
      title: finding.holders.length > 1 ? 'Chacun a son PEA' : 'PEA ouvert',
      facts: `${detail}.`,
      why: `${PEA_TAX} Verser chaque mois, quels que soient les marchés, évite de chercher le « bon moment » pour investir.`,
      action: null,
    };
  }
  const missing = finding.withoutPea.map((person) => person.name);
  const holders = finding.holders.map((holder) => holder.person.name);
  const several = missing.length > 1;
  let title = `Ouvrir un PEA pour ${joinNames(missing)}`;
  if (holders.length === 0) {
    title = several ? 'Ouvrir un PEA chacun' : 'Ouvrir un PEA';
  }
  const open = several ? 'Ouvrez-en un chacun' : 'Ouvrez-le';
  let action =
    finding.emergencyReady === true
      ? `${open} chez un courtier en ligne (souvent moins cher qu’une banque), puis versez chaque mois sur un fonds indiciel (ETF) « monde » éligible au PEA : plus diversifié qu’un ETF S&P 500, qui ne contient que des entreprises américaines.`
      : `${open} avec un petit versement pour prendre date, puis investissez davantage une fois l’épargne de précaution complète.`;
  if (finding.risk === 'prudent') {
    action += ' Profil prudent : commencez par de petits montants, car la bourse peut perdre 30 % ou plus certaines années.';
  }
  const others = holders.length === 0 ? '' : ` ${joinNames(holders)} en ${holders.length > 1 ? 'ont' : 'a'} un.`;
  return {
    ...base,
    title,
    facts: `${joinNames(missing)} ${several ? 'n’ont' : 'n’a'} pas de PEA.${others}`,
    why: `Le PEA est l’enveloppe la plus simple pour investir en bourse sur le long terme. ${PEA_TAX} Ces 5 ans comptent dès le premier versement : l’ouvrir tôt, même avec peu, permet de « prendre date ».${horizon(finding.maxAge)}`,
    action,
  };
}

function lockText(finding: EmployerStockFinding): string {
  if (finding.available >= finding.total) {
    return ' Disponible dès maintenant.';
  }
  const unlock = finding.nextUnlock === null ? null : formatMonthLong(finding.nextUnlock.slice(0, 7));
  if (finding.available > 0) {
    const rest = unlock === null ? '' : ` ; le reste se débloque à partir de ${unlock}`;
    return ` Dont ${formatEuro(finding.available)} disponibles${rest}.`;
  }
  return unlock === null ? ' Bloqué pour l’instant.' : ` Bloqué jusqu’en ${unlock}.`;
}

const EMPLOYER_RISK = 'Si l’entreprise traverse une crise, épargne et emploi peuvent être touchés en même temps.';

function employerStockCard(finding: EmployerStockFinding, people: readonly Person[]): AdviceCard {
  const list = finding.accounts
    .map(({ account }) => `${account.name} (${nameOf(people, account.ownerId)})`)
    .join(', ');
  const facts = `${list} : ${formatEuro(finding.total)}, soit ${formatShare(finding.share)} de votre patrimoine.${lockText(finding)}`;
  const base = { key: 'employer-stock', tone: finding.tone, facts, link: null };
  if (finding.status === 'ok') {
    return {
      ...base,
      title: 'Actions de l’employeur : une part raisonnable',
      why: `Les avantages du plan (décote, abondement…) sont intéressants tant que cette part reste limitée : repère courant, pas plus de 10 à 20 % du patrimoine. ${EMPLOYER_RISK}`,
      action: null,
    };
  }
  const diversify =
    'envisagez d’en vendre une part pour la placer sur un support diversifié, par exemple un ETF « monde » dans un PEA.';
  let action = `Dès que l’argent sera disponible, ${diversify}`;
  if (finding.available > 0) {
    action = `Une partie est disponible : ${diversify}`;
  } else if (finding.nextUnlock !== null) {
    action = `À chaque déblocage (le prochain en ${formatMonthLong(finding.nextUnlock.slice(0, 7))}), ${diversify}`;
  }
  return {
    ...base,
    title: 'Beaucoup d’actions de l’employeur',
    why: `${EMPLOYER_RISK} Repère courant : pas plus de 10 à 20 % du patrimoine dans une seule entreprise. Les avantages du plan (décote, abondement…) restent intéressants : il s’agit de diversifier, pas forcément d’arrêter.`,
    action,
  };
}

const CRYPTO_WHY =
  'Les cryptomonnaies peuvent perdre plus de la moitié de leur valeur en quelques mois : n’y placez que ce que vous acceptez de perdre.';

function cryptoCard(finding: CryptoFinding): AdviceCard {
  const base = {
    key: 'crypto',
    tone: finding.tone,
    facts: `${formatEuro(finding.total)}, soit ${formatShare(finding.share)} de votre patrimoine (repère pour un profil ${RISK_LABELS[finding.risk].toLowerCase()} : ${formatShare(finding.limit)} au plus).`,
    why: CRYPTO_WHY,
    link: null,
  };
  return finding.status === 'high'
    ? { ...base, title: 'Une part de cryptomonnaies élevée', action: 'Arrêtez de renforcer, ou allégez au-dessus du repère.' }
    : { ...base, title: 'Cryptomonnaies : une part limitée', action: null };
}

/** Le conseil à afficher pour un constat. */
export function adviceCard(finding: AdviceFinding, people: readonly Person[]): AdviceCard {
  switch (finding.topic) {
    case 'emergency':
      return emergencyCard(finding, people);
    case 'budget':
      return budgetCard(finding);
    case 'savings-trend':
      return trendCard(finding);
    case 'goals':
      return goalsCard(finding);
    case 'goal-horizon':
      return goalHorizonCard(finding, people);
    case 'current-account':
      return currentAccountCard(finding);
    case 'pea':
      return peaCard(finding);
    case 'employer-stock':
      return employerStockCard(finding, people);
    case 'crypto':
      return cryptoCard(finding);
  }
}

/** Ce qu'il faut compléter pour obtenir les conseils qui manquent. */
export function missingCard(info: MissingInfo): MissingCard {
  switch (info.topic) {
    case 'accounts':
      return {
        key: 'accounts',
        text: 'Ajoutez vos comptes et livrets : les conseils sur le patrimoine partent de leurs soldes.',
        link: SETTINGS_LINK,
      };
    case 'checkin':
      return {
        key: 'checkin',
        text: 'Faites votre premier bilan : les conseils sur le patrimoine partent des soldes de vos comptes.',
        link: { page: 'bilan', label: 'Ouvrir le bilan' },
      };
    case 'income':
      return {
        key: 'income',
        text: 'Ajoutez vos revenus au budget : ils donnent votre taux d’épargne et le repère de chaque compte courant.',
        link: BUDGET_LINK,
      };
    case 'expenses':
      return {
        key: 'expenses',
        text: 'Ajoutez vos dépenses au budget : elles fixent le montant de votre épargne de précaution.',
        link: BUDGET_LINK,
      };
    case 'birth-year':
      return {
        key: 'birth-year',
        text: `Indiquez l’année de naissance ${ofName(joinNames(info.people.map((person) => person.name)))} : l’horizon de placement en dépend.`,
        link: SETTINGS_LINK,
      };
    case 'goals':
      return {
        key: 'goals',
        text: 'Ajoutez vos objectifs (épargne de précaution, apport, mariage, voyage…) : les conseils suivront leur avancement et vérifieront que leurs placements vont avec leur date.',
        link: GOALS_LINK,
      };
  }
}

/** Les règles appliquées et leurs seuils, pour l'encadré « Comment ces conseils sont calculés ». */
export function ruleExplanations(profile: Profile): string[] {
  const limits = ADVICE_THRESHOLDS.crypto;
  return [
    `Épargne de précaution : les livrets disponibles (Livret A, LDDS…), comparés à ${formatMonths(profile.emergencyMonths)} de dépenses du budget, l’objectif choisi dans les Réglages. Au-delà de ${decimalFormatter.format(ADVICE_THRESHOLDS.emergencySurplus)} fois cet objectif, le surplus peut être placé.`,
    `Budget : l’épargne prévue rapportée aux revenus ; sous ${formatShare(ADVICE_THRESHOLDS.lowSavingsRate)}, elle est jugée faible.`,
    `Épargne réelle : l’argent mis de côté sur les ${ADVICE_THRESHOLDS.trendMonths} derniers bilans (hors effet des marchés), comparé à l’épargne prévue ; conforme à partir de ${formatShare(ADVICE_THRESHOLDS.onTrack)}.`,
    'Objectifs : la projection part du dernier bilan, puis ajoute chaque mois le versement prévu et le rendement supposé de l’objectif (une hypothèse que vous choisissez) ; un objectif est en retard si le montant prévu à sa date reste sous le montant visé.',
    `Placements des objectifs : pas de bourse (PEA, compte-titres, cryptomonnaies, actions de l’employeur) pour un projet à moins de ${formatDuration(ADVICE_THRESHOLDS.goalShortHorizon)} ; signalé si de l’argent est encore bloqué à la date ; une piste pour viser mieux si un projet à ${formatDuration(ADVICE_THRESHOLDS.goalLongHorizon)} ou plus n’est placé que sans risque.`,
    'Compte courant : signalé au-delà d’un mois de revenus et d’un mois de dépenses de la personne.',
    'PEA : un par personne ; à ouvrir en priorité une fois l’épargne de précaution en place.',
    `Actions de l’employeur : à surveiller au-delà de ${formatShare(ADVICE_THRESHOLDS.employerStock)} du patrimoine.`,
    `Cryptomonnaies : à surveiller au-delà de ${formatShare(limits.prudent)} du patrimoine pour un profil prudent, ${formatShare(limits.balanced)} pour un profil équilibré, ${formatShare(limits.dynamic)} pour un profil dynamique et ${formatShare(limits.aggressive)} pour un profil offensif (le vôtre : ${RISK_LABELS[profile.risk].toLowerCase()}).`,
    'Les parts du patrimoine se calculent sur les comptes au solde positif du dernier bilan.',
  ];
}
