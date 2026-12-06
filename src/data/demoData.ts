// Données fictives d'un couple imaginaire (Alex et Sam), pour développer et tester sans vraies données.
// Les montants sont inventés et calculés par des formules : ils ne décrivent personne.
import { monthRange, type MonthKey } from '../domain/month';
import type { Account, Household, Person, Snapshot } from '../domain/types';

const LAST_MONTH: MonthKey = '2026-11';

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
  { id: 'alex', name: 'Alex' },
  { id: 'sam', name: 'Sam' },
];

const plans: DemoPlan[] = [
  {
    account: { id: 'alex-courant', name: 'Compte courant', type: 'current', ownerId: 'alex' },
    from: '2025-01',
    start: 1900,
    monthly: 0,
    rate: 0,
    swing: 0.25,
  },
  {
    account: { id: 'alex-livret-a', name: 'Livret A', type: 'savings', ownerId: 'alex' },
    from: '2025-01',
    start: 9000,
    monthly: 180,
    rate: 0.0015,
    swing: 0,
  },
  {
    account: {
      id: 'alex-pee',
      name: 'Plan d’épargne entreprise',
      type: 'employee_savings',
      ownerId: 'alex',
      lockedUntil: '2029-03-01',
    },
    from: '2025-01',
    start: 6500,
    monthly: 350,
    rate: 0.006,
    swing: 0.05,
  },
  {
    account: { id: 'alex-crypto', name: 'Portefeuille crypto', type: 'crypto', ownerId: 'alex' },
    from: '2025-01',
    start: 1200,
    monthly: 40,
    rate: 0.01,
    swing: 0.2,
  },
  {
    account: { id: 'sam-courant', name: 'Compte courant', type: 'current', ownerId: 'sam' },
    from: '2025-01',
    start: 1400,
    monthly: 0,
    rate: 0,
    swing: 0.3,
  },
  {
    account: { id: 'sam-ldds', name: 'LDDS', type: 'savings', ownerId: 'sam' },
    from: '2025-01',
    start: 3500,
    monthly: 120,
    rate: 0.0015,
    swing: 0,
  },
  {
    // Pas de relevé en novembre : montre le cas « non mis à jour ».
    account: { id: 'sam-pel', name: 'PEL', type: 'home_savings', ownerId: 'sam' },
    from: '2025-01',
    to: '2026-10',
    start: 5000,
    monthly: 45,
    rate: 0.0015,
    swing: 0,
  },
  {
    account: { id: 'sam-assurance-vie', name: 'Assurance-vie', type: 'life_insurance', ownerId: 'sam' },
    from: '2025-06',
    start: 1000,
    monthly: 100,
    rate: 0.003,
    swing: 0.02,
  },
  {
    // Ouvert en mars 2026 : montre le cas « nouveau compte ».
    account: { id: 'sam-pea', name: 'PEA', type: 'pea', ownerId: 'sam' },
    from: '2026-03',
    start: 500,
    monthly: 150,
    rate: 0.006,
    swing: 0.06,
  },
];

function snapshotsFor(plan: DemoPlan, seed: number): Snapshot[] {
  let base = plan.start;
  return monthRange(plan.from, plan.to ?? LAST_MONTH).map((month, index) => {
    if (index > 0) {
      base = base * (1 + plan.rate) + plan.monthly;
    }
    // Hauts et bas réguliers (sinus plutôt que hasard) : les tests restent reproductibles.
    const wave = Math.sin(index * 1.3 + seed) * plan.swing;
    return { accountId: plan.account.id, month, balance: Math.round(base * (1 + wave)) };
  });
}

/** Le foyer fictif de démonstration. */
export const demoHousehold: Household = {
  people,
  accounts: plans.map((plan) => plan.account),
  snapshots: plans.flatMap((plan, index) => snapshotsFor(plan, index)),
};
