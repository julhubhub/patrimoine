// Données fictives d'un couple imaginaire (Alex et Sam), pour développer et tester sans vraies données.
// Les montants sont inventés et calculés par des formules : ils ne décrivent personne.
import { addMonths, monthRange, type MonthKey } from '../domain/month';
import { isInvestedType, type Account, type AppData, type BudgetLine, type Goal, type MonthRecord, type Person } from '../domain/types';

const LAST_MONTH: MonthKey = '2026-11';
// Les versements ne sont connus que pour les derniers mois, comme après un import de l'historique.
// « @__PURE__ » : la version publiée ne garde pas ces données fictives (aucun effet de bord ici).
const CONTRIBUTIONS_FROM: MonthKey = /* @__PURE__ */ addMonths(LAST_MONTH, -5);

interface DemoPlan {
  account: Account;
  /** Premier et dernier mois avec un relevé (par défaut, le dernier mois de la démo). */
  from: MonthKey;
  to?: MonthKey;
  /** Solde du premier mois, en euros. */
  start: number;
  /** Versement chaque mois, en euros. */
  monthly: number;
  /** Rendement moyen par mois (0,004 = 0,4 %). */
  rate: number;
  /** Ampleur des hauts et des bas (0,05 = ±5 %). */
  swing: number;
}

const people: Person[] = [
  { id: 'alex', name: 'Alex', birthYear: 1999 },
  { id: 'sam', name: 'Sam', birthYear: 2000 },
];

const plans: DemoPlan[] = [
  {
    account: { id: 'alex-courant', name: 'Compte courant', type: 'current', ownerId: 'alex', institution: 'Banque Bleue' },
    from: '2025-01',
    start: 1900,
    monthly: 0,
    rate: 0,
    swing: 0.25,
  },
  {
    account: { id: 'alex-livret-a', name: 'Livret A', type: 'savings', ownerId: 'alex', institution: 'Banque Bleue' },
    from: '2025-01',
    start: 9000,
    monthly: 180,
    rate: 0.0015,
    swing: 0,
  },
  {
    account: {
      id: 'alex-pee',
      name: 'Plan d’actions salarié',
      type: 'employee_savings',
      ownerId: 'alex',
      institution: 'Gestionnaire Épargne',
      lockedUntil: '2029-03-01',
      monthlyContribution: 350,
      employerStock: true,
    },
    from: '2025-01',
    start: 6500,
    monthly: 350,
    rate: 0.006,
    swing: 0.05,
  },
  {
    account: {
      id: 'alex-crypto',
      name: 'Portefeuille crypto',
      type: 'crypto',
      ownerId: 'alex',
      institution: 'Courtier en ligne',
      monthlyContribution: 40,
    },
    from: '2025-01',
    start: 1200,
    monthly: 40,
    rate: 0.01,
    swing: 0.2,
  },
  {
    account: { id: 'sam-courant', name: 'Compte courant', type: 'current', ownerId: 'sam', institution: 'Banque Verte' },
    from: '2025-01',
    start: 1400,
    monthly: 0,
    rate: 0,
    swing: 0.3,
  },
  {
    account: { id: 'sam-ldds', name: 'LDDS', type: 'savings', ownerId: 'sam', institution: 'Banque Verte' },
    from: '2025-01',
    start: 3500,
    monthly: 120,
    rate: 0.0015,
    swing: 0,
  },
  {
    // Pas de relevé en novembre : montre le cas « non mis à jour ».
    account: { id: 'sam-pel', name: 'PEL', type: 'home_savings', ownerId: 'sam', institution: 'Banque Verte' },
    from: '2025-01',
    to: '2026-10',
    start: 5000,
    monthly: 45,
    rate: 0.0015,
    swing: 0,
  },
  {
    account: {
      id: 'sam-assurance-vie',
      name: 'Assurance-vie',
      type: 'life_insurance',
      ownerId: 'sam',
      institution: 'Assureur Mutuel',
      monthlyContribution: 100,
    },
    from: '2025-06',
    start: 1000,
    monthly: 100,
    rate: 0.003,
    swing: 0.02,
  },
  {
    // Ouvert en mars 2026 : montre le cas « nouveau compte ».
    account: {
      id: 'sam-pea',
      name: 'PEA',
      type: 'pea',
      ownerId: 'sam',
      institution: 'Courtier en ligne',
      monthlyContribution: 150,
    },
    from: '2026-03',
    start: 500,
    monthly: 150,
    rate: 0.006,
    swing: 0.06,
  },
];

function balancesFor(plan: DemoPlan, seed: number): Map<MonthKey, number> {
  let base = plan.start;
  const balances = new Map<MonthKey, number>();
  monthRange(plan.from, plan.to ?? LAST_MONTH).forEach((month, index) => {
    if (index > 0) {
      base = base * (1 + plan.rate) + plan.monthly;
    }
    // Hauts et bas réguliers (sinus plutôt que hasard) : les tests restent reproductibles.
    const wave = Math.sin(index * 1.3 + seed) * plan.swing;
    balances.set(month, Math.round(base * (1 + wave)));
  });
  return balances;
}

function buildMonths(): MonthRecord[] {
  const series = plans.map((plan, index) => ({ plan, balances: balancesFor(plan, index) }));
  return monthRange('2025-01', LAST_MONTH).map((month) => {
    const record: MonthRecord = {
      month,
      balances: {},
      savedAt: `${addMonths(month, 1)}-02T09:00:00.000Z`,
      source: month < CONTRIBUTIONS_FROM ? 'import' : 'checkin',
    };
    const contributions: Record<string, number> = {};
    for (const { plan, balances } of series) {
      const balance = balances.get(month);
      if (balance === undefined) {
        continue;
      }
      record.balances[plan.account.id] = balance;
      // Premier mois d'un compte : son solde de départ n'est pas un versement du mois.
      if (isInvestedType(plan.account.type) && month !== plan.from) {
        contributions[plan.account.id] = plan.monthly;
      }
    }
    if (record.source === 'checkin') {
      record.contributions = contributions;
    }
    return record;
  });
}

const budget: BudgetLine[] = [
  { id: 'revenu-alex', kind: 'income', label: 'Salaire', amount: 2650, owner: 'alex', split: 'equal', firstShare: 0.5 },
  { id: 'revenu-sam', kind: 'income', label: 'Salaire', amount: 2150, owner: 'sam', split: 'equal', firstShare: 0.5 },
  { id: 'loyer', kind: 'expense', label: 'Loyer', amount: 1250, owner: 'shared', split: 'income', firstShare: 0.5 },
  { id: 'courses', kind: 'expense', label: 'Courses', amount: 450, owner: 'shared', split: 'custom', firstShare: 0.6 },
  { id: 'energie', kind: 'expense', label: 'Énergie', amount: 85, owner: 'shared', split: 'equal', firstShare: 0.5 },
  { id: 'internet', kind: 'expense', label: 'Internet', amount: 30, owner: 'shared', split: 'equal', firstShare: 0.5 },
  {
    id: 'assurance-habitation',
    kind: 'expense',
    label: 'Assurance habitation',
    amount: 16,
    owner: 'shared',
    split: 'equal',
    firstShare: 0.5,
  },
  { id: 'telephone-alex', kind: 'expense', label: 'Téléphone', amount: 15, owner: 'alex', split: 'equal', firstShare: 0.5 },
  { id: 'transport-sam', kind: 'expense', label: 'Transports', amount: 45, owner: 'sam', split: 'equal', firstShare: 0.5 },
  { id: 'mutuelle-sam', kind: 'expense', label: 'Mutuelle', amount: 35, owner: 'sam', split: 'equal', firstShare: 0.5 },
  { id: 'epargne-alex', kind: 'saving', label: 'Livret A', amount: 180, owner: 'alex', split: 'equal', firstShare: 0.5 },
  { id: 'pee-alex', kind: 'saving', label: 'Plan d’actions salarié', amount: 350, owner: 'alex', split: 'equal', firstShare: 0.5 },
  { id: 'pea-sam', kind: 'saving', label: 'PEA', amount: 150, owner: 'sam', split: 'equal', firstShare: 0.5 },
  { id: 'av-sam', kind: 'saving', label: 'Assurance-vie', amount: 100, owner: 'sam', split: 'equal', firstShare: 0.5 },
];

const goals: Goal[] = [
  {
    id: 'precaution',
    name: 'Épargne de précaution',
    target: 15000,
    targetMonth: '2027-06',
    accountIds: ['alex-livret-a', 'sam-ldds'],
    startAmount: 0,
    monthly: 300,
    annualRate: 0.015,
  },
  {
    id: 'apport',
    name: 'Apport pour un achat',
    target: 40000,
    targetMonth: '2030-12',
    accountIds: ['sam-assurance-vie', 'sam-pea'],
    startAmount: 0,
    monthly: 250,
    annualRate: 0.04,
  },
  {
    id: 'voyage',
    name: 'Voyage',
    target: 3000,
    targetMonth: '2027-08',
    accountIds: [],
    startAmount: 1800,
    monthly: 150,
    annualRate: 0,
  },
];

/** Le foyer fictif de démonstration, au complet. */
export const demoData: AppData = {
  settings: {
    people,
    profile: {
      risk: 'balanced',
      emergencyMonths: 4,
      notes: 'Projet d’achat d’un appartement d’ici quatre ans. Mariage envisagé.',
    },
  },
  accounts: /* @__PURE__ */ plans.map((plan) => plan.account),
  months: /* @__PURE__ */ buildMonths(),
  budget,
  goals,
  analyses: [],
};
