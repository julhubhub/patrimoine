import { describe, expect, it } from 'vitest';
import { adviceReport, type AdviceFinding, type AdviceReport, type AdviceTopic } from './advice';
import type { Account, AppData, BudgetLine, Goal, MonthRecord, Person, Profile } from './types';

// Couple fictif. Les montants sont choisis pour se vérifier à la main.
const alex: Person = { id: 'alex', name: 'Alex', birthYear: 1999 };
const sam: Person = { id: 'sam', name: 'Sam', birthYear: 2000 };
const TODAY = new Date(2026, 11, 7);

const accounts: Account[] = [
  { id: 'a-cc', name: 'Compte courant', type: 'current', ownerId: 'alex' },
  { id: 'a-la', name: 'Livret A', type: 'savings', ownerId: 'alex' },
  {
    id: 'a-plan',
    name: 'Plan d’actions',
    type: 'employee_savings',
    ownerId: 'alex',
    employerStock: true,
    lockedUntil: '2029-03-01',
    monthlyContribution: 200,
  },
  { id: 'a-btc', name: 'Crypto', type: 'crypto', ownerId: 'alex' },
  { id: 's-cc', name: 'Compte courant', type: 'current', ownerId: 'sam' },
  { id: 's-ldds', name: 'LDDS', type: 'savings', ownerId: 'sam' },
  { id: 's-pea', name: 'PEA', type: 'pea', ownerId: 'sam', monthlyContribution: 100 },
];

function record(month: string, balances: Record<string, number>, contributions?: Record<string, number>): MonthRecord {
  return { month, balances, contributions, savedAt: `${month}-28T10:00:00.000Z`, source: 'checkin' };
}

// Argent mis de côté (variation hors placements + versements) : 750 € en septembre, 650 € en octobre,
// 700 € en novembre, soit 700 € par mois en moyenne.
const months: MonthRecord[] = [
  record('2026-08', { 'a-cc': 2000, 'a-la': 9000, 'a-plan': 7400, 'a-btc': 900, 's-cc': 1500, 's-ldds': 5300, 's-pea': 1700 }),
  record(
    '2026-09',
    { 'a-cc': 2100, 'a-la': 9300, 'a-plan': 7600, 'a-btc': 950, 's-cc': 1450, 's-ldds': 5400, 's-pea': 1800 },
    { 'a-plan': 200, 'a-btc': 0, 's-pea': 100 },
  ),
  record(
    '2026-10',
    { 'a-cc': 2000, 'a-la': 9600, 'a-plan': 7800, 'a-btc': 900, 's-cc': 1500, 's-ldds': 5500, 's-pea': 1900 },
    { 'a-plan': 200, 'a-btc': 0, 's-pea': 100 },
  ),
  // Patrimoine en novembre : 30 000 €, dont 15 500 € de livrets.
  record(
    '2026-11',
    { 'a-cc': 2000, 'a-la': 10000, 'a-plan': 8000, 'a-btc': 1000, 's-cc': 1500, 's-ldds': 5500, 's-pea': 2000 },
    { 'a-plan': 200, 'a-btc': 0, 's-pea': 100 },
  ),
];

// Revenus 5 000 €, dépenses 1 500 € (Alex 900 €, Sam 600 €), reste 2 900 €.
// Épargne prévue 600 € (12 %) : versements des comptes (plan 200 €, PEA 100 €) et une ancienne ligne du budget (300 €).
const budget: BudgetLine[] = [
  { id: 'r-alex', kind: 'income', label: 'Salaire', amount: 3000, owner: 'alex', split: 'equal', firstShare: 0.5 },
  { id: 'r-sam', kind: 'income', label: 'Salaire', amount: 2000, owner: 'sam', split: 'equal', firstShare: 0.5 },
  { id: 'loyer', kind: 'expense', label: 'Loyer', amount: 1000, owner: 'shared', split: 'income', firstShare: 0.5 },
  { id: 'courses', kind: 'expense', label: 'Courses', amount: 400, owner: 'shared', split: 'equal', firstShare: 0.5 },
  { id: 'sport', kind: 'expense', label: 'Sport', amount: 100, owner: 'alex', split: 'equal', firstShare: 0.5 },
  { id: 'e-alex', kind: 'saving', label: 'Livret A', amount: 300, owner: 'alex', split: 'equal', firstShare: 0.5 },
];

const BALANCED: Profile = { risk: 'balanced', emergencyMonths: 4, notes: '' };

function makeData(changes: Partial<AppData> = {}, profile: Profile = BALANCED): AppData {
  return { settings: { people: [alex, sam], profile }, accounts, months, budget, goals: [], analyses: [], ...changes };
}

function find<T extends AdviceTopic>(report: AdviceReport, topic: T): Extract<AdviceFinding, { topic: T }> | undefined {
  return report.findings.find((finding): finding is Extract<AdviceFinding, { topic: T }> => finding.topic === topic);
}

function withBalance(month: string, accountId: string, balance: number): MonthRecord[] {
  return months.map((item) =>
    item.month === month ? { ...item, balances: { ...item.balances, [accountId]: balance } } : item,
  );
}

describe('adviceReport', () => {
  it('classe les constats du plus urgent au plus rassurant, puis par thème', () => {
    const report = adviceReport(makeData(), TODAY);
    expect(report.month).toBe('2026-11');
    expect(report.findings.map((finding) => [finding.topic, finding.tone])).toEqual([
      ['pea', 'act'],
      ['emergency', 'watch'],
      ['employer-stock', 'watch'],
      ['budget', 'good'],
      ['savings-trend', 'good'],
      ['crypto', 'good'],
    ]);
    // Aucun objectif dans ces données : c'est la seule information qui manque.
    expect(report.missing).toEqual([{ topic: 'goals' }]);
  });

  describe('épargne de précaution', () => {
    it('compare les livrets disponibles à l’objectif en mois de dépenses', () => {
      const emergency = find(adviceReport(makeData(), TODAY), 'emergency');
      expect(emergency).toMatchObject({
        status: 'surplus',
        monthlyExpenses: 1500,
        targetMonths: 4,
        target: 6000,
        fund: 15500,
        gap: 9500,
        // 9 500 € sur 12 mois : 791,67 €, arrondi à 790 €.
        suggestedMonthly: 790,
      });
      expect(emergency?.coveredMonths).toBeCloseTo(10.33, 2);
      expect(emergency?.accounts.map((item) => [item.account.id, item.balance])).toEqual([
        ['a-la', 10000],
        ['s-ldds', 5500],
      ]);
    });

    it('demande de compléter les livrets sous l’objectif', () => {
      const emergency = find(adviceReport(makeData({}, { risk: 'balanced', emergencyMonths: 12, notes: '' }), TODAY), 'emergency');
      expect(emergency).toMatchObject({ status: 'below', tone: 'act', target: 18000, gap: 2500, suggestedMonthly: null });
    });

    it('est au vert entre l’objectif et 1,5 fois l’objectif', () => {
      const emergency = find(adviceReport(makeData({}, { risk: 'balanced', emergencyMonths: 8, notes: '' }), TODAY), 'emergency');
      expect(emergency).toMatchObject({ status: 'reached', tone: 'good', target: 12000, gap: 0 });
    });

    it('ne compte pas un livret bloqué', () => {
      const locked = accounts.map((account) =>
        account.id === 's-ldds' ? { ...account, lockedUntil: '2027-06-01' } : account,
      );
      expect(find(adviceReport(makeData({ accounts: locked }), TODAY), 'emergency')?.fund).toBe(10000);
    });

    it('ne compte pas un livret réglé sur « Mobilisable » ou « Bloqué »', () => {
      const chosen = accounts.map((account) =>
        account.id === 's-ldds' ? { ...account, liquidity: 'locked' as const } : account,
      );
      expect(find(adviceReport(makeData({ accounts: chosen }), TODAY), 'emergency')?.fund).toBe(10000);
    });

    it('attend les dépenses du budget', () => {
      const report = adviceReport(makeData({ budget: budget.filter((line) => line.kind !== 'expense') }), TODAY);
      expect(find(report, 'emergency')).toBeUndefined();
      expect(report.missing).toEqual([{ topic: 'expenses' }, { topic: 'goals' }]);
    });
  });

  describe('budget', () => {
    it('calcule le taux d’épargne prévu', () => {
      expect(find(adviceReport(makeData(), TODAY), 'budget')).toEqual({
        topic: 'budget',
        tone: 'good',
        status: 'good',
        income: 5000,
        expenses: 1500,
        savings: 600,
        remaining: 2900,
        savingsRate: 0.12,
      });
    });

    it('signale une épargne prévue sous 10 % des revenus', () => {
      const low = budget.map((line) => (line.id === 'e-alex' ? { ...line, amount: 100 } : line));
      expect(find(adviceReport(makeData({ budget: low }), TODAY), 'budget')).toMatchObject({
        status: 'low',
        tone: 'watch',
        savingsRate: 0.08,
      });
    });

    it('signale un budget qui dépasse les revenus', () => {
      const over = budget.map((line) => (line.id === 'loyer' ? { ...line, amount: 4500 } : line));
      expect(find(adviceReport(makeData({ budget: over }), TODAY), 'budget')).toMatchObject({
        status: 'over',
        tone: 'act',
        remaining: -600,
      });
    });

    it('attend les revenus', () => {
      const report = adviceReport(makeData({ budget: budget.filter((line) => line.kind !== 'income') }), TODAY);
      expect(find(report, 'budget')).toBeUndefined();
      expect(report.missing).toEqual([{ topic: 'income' }, { topic: 'goals' }]);
    });
  });

  describe('épargne réelle', () => {
    it('compare la moyenne des trois derniers bilans à l’épargne prévue', () => {
      expect(find(adviceReport(makeData(), TODAY), 'savings-trend')).toEqual({
        topic: 'savings-trend',
        tone: 'good',
        status: 'on-track',
        months: [
          { month: '2026-09', saved: 750 },
          { month: '2026-10', saved: 650 },
          { month: '2026-11', saved: 700 },
        ],
        average: 700,
        planned: 600,
      });
    });

    it('signale une épargne réelle sous 90 % de l’épargne prévue', () => {
      const more = budget.map((line) => (line.id === 'e-alex' ? { ...line, amount: 500 } : line));
      expect(find(adviceReport(makeData({ budget: more }), TODAY), 'savings-trend')).toMatchObject({
        status: 'below',
        tone: 'watch',
        planned: 800,
      });
    });

    it('signale une épargne qui diminue', () => {
      // Novembre : 2 600 € retirés du Livret A, soit −2 300 € mis de côté ce mois-là ; moyenne : −300 €.
      const report = adviceReport(makeData({ months: withBalance('2026-11', 'a-la', 7000) }), TODAY);
      expect(find(report, 'savings-trend')).toMatchObject({ status: 'negative', tone: 'act' });
      expect(find(report, 'savings-trend')?.average).toBeCloseTo(-300, 6);
    });

    it('ignore les mois sans bilan et les mois sans versements connus', () => {
      const partial = months
        .filter((item) => item.month !== '2026-10')
        .map((item) => (item.month === '2026-11' ? { ...item, contributions: undefined } : item));
      expect(find(adviceReport(makeData({ months: partial }), TODAY), 'savings-trend')).toBeUndefined();
    });

    it('n’est pas calculée sans épargne prévue', () => {
      const none = budget.filter((line) => line.kind !== 'saving');
      const noContribution = accounts.map(({ monthlyContribution: _unused, ...account }) => account);
      expect(find(adviceReport(makeData({ budget: none, accounts: noContribution }), TODAY), 'savings-trend')).toBeUndefined();
    });
  });

  describe('comptes courants', () => {
    it('ne dit rien sous un mois de revenus et un mois de dépenses', () => {
      expect(find(adviceReport(makeData(), TODAY), 'current-account')).toBeUndefined();
    });

    it('signale l’argent qui dort au-delà', () => {
      const report = adviceReport(makeData({ months: withBalance('2026-11', 'a-cc', 5000) }), TODAY);
      // Seuil d'Alex : 3 000 € de revenus + 900 € de dépenses.
      expect(find(report, 'current-account')).toMatchObject({
        tone: 'watch',
        person: alex,
        balance: 5000,
        threshold: 3900,
        excess: 1100,
      });
    });
  });

  describe('PEA', () => {
    it('repère qui n’a pas de PEA, et en fait une priorité quand la précaution est en place', () => {
      expect(find(adviceReport(makeData(), TODAY), 'pea')).toEqual({
        topic: 'pea',
        tone: 'act',
        withoutPea: [alex],
        holders: [{ person: sam, balance: 2000, monthly: 100 }],
        emergencyReady: true,
        maxAge: 27,
        risk: 'balanced',
      });
    });

    it('reste à surveiller tant que la précaution n’est pas complète ou pas connue', () => {
      const below = makeData({}, { risk: 'prudent', emergencyMonths: 12, notes: '' });
      expect(find(adviceReport(below, TODAY), 'pea')).toMatchObject({ tone: 'watch', emergencyReady: false });
      const unknown = makeData({ budget: [] });
      expect(find(adviceReport(unknown, TODAY), 'pea')).toMatchObject({ tone: 'watch', emergencyReady: null });
    });

    it('est au vert quand chacun a un PEA ouvert, même sans solde encore', () => {
      const both = [...accounts, { id: 'a-pea', name: 'PEA', type: 'pea', ownerId: 'alex' } satisfies Account];
      expect(find(adviceReport(makeData({ accounts: both }), TODAY), 'pea')).toMatchObject({
        tone: 'good',
        withoutPea: [],
        holders: [
          { person: alex, balance: 0, monthly: 0 },
          { person: sam, balance: 2000, monthly: 100 },
        ],
      });
    });

    it('ne compte pas un PEA clôturé, et ignore l’âge si une année de naissance manque', () => {
      const closed = accounts.map((account) => (account.id === 's-pea' ? { ...account, closedFrom: '2026-12' } : account));
      const report = adviceReport(
        makeData({
          accounts: closed,
          settings: { people: [alex, { id: 'sam', name: 'Sam' }], profile: { risk: 'balanced', emergencyMonths: 4, notes: '' } },
        }),
        TODAY,
      );
      expect(find(report, 'pea')).toMatchObject({ withoutPea: [alex, { id: 'sam', name: 'Sam' }], maxAge: null });
      expect(report.missing).toEqual([{ topic: 'birth-year', people: [{ id: 'sam', name: 'Sam' }] }, { topic: 'goals' }]);
    });
  });

  describe('actions de l’employeur', () => {
    it('mesure leur part du patrimoine et leur date de déblocage', () => {
      const employer = find(adviceReport(makeData(), TODAY), 'employer-stock');
      expect(employer).toMatchObject({ status: 'high', tone: 'watch', total: 8000, available: 0, nextUnlock: '2029-03-01' });
      expect(employer?.share).toBeCloseTo(8000 / 30000, 10);
    });

    it('compte la partie débloquée', () => {
      const employer = find(adviceReport(makeData(), new Date(2029, 3, 2)), 'employer-stock');
      expect(employer).toMatchObject({ available: 8000, nextUnlock: null });
    });

    it('est au vert sous 20 % du patrimoine', () => {
      const report = adviceReport(makeData({ months: withBalance('2026-11', 'a-plan', 5000) }), TODAY);
      expect(find(report, 'employer-stock')).toMatchObject({ status: 'ok', tone: 'good' });
    });
  });

  describe('cryptomonnaies', () => {
    it('compare leur part au repère du profil', () => {
      expect(find(adviceReport(makeData(), TODAY), 'crypto')).toMatchObject({ status: 'ok', limit: 0.05 });
      const prudent = makeData({}, { risk: 'prudent', emergencyMonths: 4, notes: '' });
      expect(find(adviceReport(prudent, TODAY), 'crypto')).toMatchObject({ status: 'high', tone: 'watch', limit: 0.02 });
      const aggressive = makeData({}, { risk: 'aggressive', emergencyMonths: 4, notes: '' });
      expect(find(adviceReport(aggressive, TODAY), 'crypto')).toMatchObject({ status: 'ok', limit: 0.15 });
    });
  });

  describe('objectifs', () => {
    function goal(changes: Partial<Goal>): Goal {
      return {
        id: 'g',
        name: 'Objectif',
        target: 10000,
        targetMonth: '2030-12',
        accountIds: [],
        startAmount: 0,
        monthly: 0,
        annualRate: 0,
        ...changes,
      };
    }

    // Livrets : 15 500 € fin novembre, objectif de 15 000 € atteint.
    const precaution = goal({
      id: 'precaution',
      name: 'Précaution',
      target: 15000,
      targetMonth: '2027-06',
      accountIds: ['a-la', 's-ldds'],
      monthly: 300,
    });
    // PEA : 2 000 € + 49 × 250 € = 14 250 € fin décembre 2030, pour 40 000 € visés.
    const apport = goal({ id: 'apport', name: 'Apport', target: 40000, accountIds: ['s-pea'], monthly: 250 });

    function horizonOf(goals: Goal[]) {
      return adviceReport(makeData({ goals }), TODAY)
        .findings.filter((finding) => finding.topic === 'goal-horizon')
        .map((finding) => [finding.projection.goal.id, finding.issue, finding.horizon, finding.accounts.map((item) => item.account.id)]);
    }

    it('signale les objectifs en retard ou à la date passée', () => {
      const ancien = goal({ id: 'ancien', name: 'Ancien', targetMonth: '2026-09', startAmount: 100 });
      const finding = find(adviceReport(makeData({ goals: [apport, precaution, ancien] }), TODAY), 'goals');
      expect(finding?.tone).toBe('watch');
      expect(finding?.behind.map((item) => [item.goal.id, item.status])).toEqual([
        ['ancien', 'past'],
        ['apport', 'late'],
      ]);
      expect(finding?.behind[1]).toMatchObject({ projected: 14250, requiredMonthly: 776 });
      expect(finding?.fine.map((item) => item.goal.id)).toEqual(['precaution']);
    });

    it('est au vert quand chaque objectif est atteint ou en bonne voie', () => {
      const finding = find(adviceReport(makeData({ goals: [precaution, { ...apport, monthly: 800 }] }), TODAY), 'goals');
      expect(finding?.tone).toBe('good');
      expect(finding?.behind).toEqual([]);
      expect(finding?.fine.map((item) => item.status)).toEqual(['reached', 'on-track']);
    });

    it('signale la bourse pour un projet à moins de 5 ans', () => {
      // De décembre 2026 à décembre 2030 : 48 mois.
      expect(horizonOf([apport])).toEqual([['apport', 'market-short', 48, ['s-pea']]]);
    });

    it('signale de l’argent encore bloqué à la date visée, en priorité', () => {
      // Le plan d'actions (bloqué jusqu'en mars 2029) est aussi en bourse : un seul constat, le blocage.
      const mariage = goal({ id: 'mariage', targetMonth: '2028-06', accountIds: ['a-plan', 'a-la'] });
      expect(horizonOf([mariage])).toEqual([['mariage', 'locked', 18, ['a-plan']]]);
      // Débloqué avant la date : plus de blocage, mais toujours de la bourse à moins de 5 ans.
      expect(horizonOf([{ ...mariage, targetMonth: '2029-06' }])).toEqual([['mariage', 'market-short', 30, ['a-plan']]]);
    });

    it('propose de viser mieux pour un projet lointain placé seulement sans risque', () => {
      const retraite = goal({ id: 'retraite', target: 100000, targetMonth: '2040-01', accountIds: ['s-ldds', 'a-cc'] });
      expect(horizonOf([retraite])).toEqual([['retraite', 'safe-long', 157, ['s-ldds', 'a-cc']]]);
      // 95 mois : en dessous des 8 ans, rien à dire.
      expect(horizonOf([{ ...retraite, targetMonth: '2034-11' }])).toEqual([]);
    });

    it('ne dit rien d’un projet proche sans risque, d’un projet lointain en bourse ou d’un objectif sans compte', () => {
      const lointain = goal({ id: 'lointain', targetMonth: '2040-01', accountIds: ['s-pea'] });
      const voyage = goal({ id: 'voyage', targetMonth: '2027-08', startAmount: 600, monthly: 150 });
      expect(horizonOf([precaution, lointain, voyage])).toEqual([]);
    });

    it('projette les objectifs même sans bilan', () => {
      const voyage = goal({ id: 'voyage', target: 3000, targetMonth: '2027-08', startAmount: 1800, monthly: 150 });
      const report = adviceReport(makeData({ months: [], goals: [voyage] }), TODAY);
      expect(report.findings.map((finding) => [finding.topic, finding.tone])).toEqual([
        ['budget', 'good'],
        ['goals', 'good'],
      ]);
      expect(report.missing).toEqual([{ topic: 'checkin' }]);
    });
  });

  describe('informations manquantes', () => {
    it('demande les comptes, puis le premier bilan', () => {
      const empty = adviceReport(makeData({ accounts: [], months: [], budget: [] }), TODAY);
      expect(empty).toEqual({
        month: null,
        findings: [],
        missing: [{ topic: 'accounts' }, { topic: 'income' }, { topic: 'expenses' }, { topic: 'goals' }],
      });
      const noCheckin = adviceReport(makeData({ months: [] }), TODAY);
      expect(noCheckin.missing).toEqual([{ topic: 'checkin' }, { topic: 'goals' }]);
      // Sans solde, seul le budget peut être commenté.
      expect(noCheckin.findings.map((finding) => finding.topic)).toEqual(['budget']);
    });
  });
});
