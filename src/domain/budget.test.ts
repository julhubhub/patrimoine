import { describe, expect, it } from 'vitest';
import { allocate, budgetSummary, incomeShares, lineShares, savingsRate, splitWeights, accountSavingLines, budgetLines, legacySavings } from './budget';
import { SHARED, type Account, type BudgetLine, type Person } from './types';

// Foyer fictif.
const alex: Person = { id: 'alex', name: 'Alex' };
const sam: Person = { id: 'sam', name: 'Sam' };
const people = [alex, sam];

function line(id: string, fields: Partial<BudgetLine>): BudgetLine {
  return { id, kind: 'expense', label: id, amount: 0, owner: SHARED, split: 'equal', firstShare: 0.5, ...fields };
}

const salaries = [
  line('salaire-alex', { kind: 'income', amount: 3000, owner: 'alex' }),
  line('salaire-sam', { kind: 'income', amount: 2000, owner: 'sam' }),
];

describe('incomeShares', () => {
  it('calcule la part de chacun dans les revenus personnels', () => {
    const shares = incomeShares(salaries, people);
    expect(shares?.get('alex')).toBeCloseTo(0.6);
    expect(shares?.get('sam')).toBeCloseTo(0.4);
  });

  it('additionne plusieurs revenus d’une même personne', () => {
    const shares = incomeShares([...salaries, line('prime-sam', { kind: 'income', amount: 1000, owner: 'sam' })], people);
    expect(shares?.get('alex')).toBeCloseTo(0.5);
  });

  it('ignore les revenus communs, ceux d’une personne inconnue et les autres lignes', () => {
    const lines = [
      ...salaries,
      line('aide', { kind: 'income', amount: 500, owner: SHARED }),
      line('inconnu', { kind: 'income', amount: 9000, owner: 'qui' }),
      line('loyer', { amount: 1000, owner: 'alex' }),
    ];
    expect(incomeShares(lines, people)?.get('alex')).toBeCloseTo(0.6);
  });

  it('renvoie null tant qu’aucun revenu n’est saisi', () => {
    expect(incomeShares([line('loyer', { amount: 1000 })], people)).toBeNull();
    expect(incomeShares([line('zero', { kind: 'income', amount: 0, owner: 'alex' })], people)).toBeNull();
  });
});

describe('splitWeights', () => {
  const shares = new Map([
    ['alex', 0.6],
    ['sam', 0.4],
  ]);

  it('partage à parts égales', () => {
    expect(splitWeights(line('x', { split: 'equal' }), people, shares)).toEqual([0.5, 0.5]);
  });

  it('partage au prorata des revenus', () => {
    expect(splitWeights(line('x', { split: 'income' }), people, shares)).toEqual([0.6, 0.4]);
  });

  it('partage à parts égales au lieu du prorata tant qu’aucun revenu n’est saisi', () => {
    expect(splitWeights(line('x', { split: 'income' }), people, null)).toEqual([0.5, 0.5]);
  });

  it('donne la part choisie à la première personne et partage le reste entre les autres', () => {
    expect(splitWeights(line('x', { split: 'custom', firstShare: 0.6 }), people, null)).toEqual([0.6, 0.4]);
    const trio = [...people, { id: 'lou', name: 'Lou' }];
    expect(splitWeights(line('x', { split: 'custom', firstShare: 0.5 }), trio, null)).toEqual([0.5, 0.25, 0.25]);
  });

  it('donne tout à la seule personne du foyer, et rien sans personne', () => {
    expect(splitWeights(line('x', { split: 'custom', firstShare: 0.6 }), [alex], null)).toEqual([1]);
    expect(splitWeights(line('x', {}), [], null)).toEqual([]);
  });
});

describe('allocate', () => {
  it('répartit au centime près', () => {
    expect(allocate(85, [0.5, 0.5])).toEqual([42.5, 42.5]);
    expect(allocate(1250, [0.6, 0.4])).toEqual([750, 500]);
  });

  it('ne perd ni ne crée de centime', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([33.34, 33.33, 33.33]);
    expect(allocate(0.01, [0.5, 0.5])).toEqual([0.01, 0]);
    for (const amount of [0.07, 9.99, 85, 1234.56, 99999.99]) {
      for (const weights of [[0.55, 0.45], [1 / 3, 2 / 3], [0.2, 0.3, 0.5], [0.123, 0.877]]) {
        const parts = allocate(amount, weights);
        expect(Math.round(parts.reduce((sum, part) => sum + part, 0) * 100)).toBe(Math.round(amount * 100));
      }
    }
  });

  it('renvoie des zéros sans poids', () => {
    expect(allocate(50, [0, 0])).toEqual([0, 0]);
    expect(allocate(50, [])).toEqual([]);
  });
});

describe('lineShares', () => {
  it('donne toute une ligne personnelle à sa personne', () => {
    expect(lineShares(line('tel', { amount: 15, owner: 'alex' }), people, null)).toEqual(new Map([['alex', 15]]));
  });

  it('partage une ligne commune', () => {
    const shares = lineShares(line('courses', { amount: 450, split: 'custom', firstShare: 0.6 }), people, null);
    expect(shares).toEqual(
      new Map([
        ['alex', 270],
        ['sam', 180],
      ]),
    );
  });

  it('ne rattache à personne une ligne d’une personne inconnue', () => {
    expect(lineShares(line('x', { amount: 10, owner: 'qui' }), people, null).size).toBe(0);
  });
});

describe('budgetSummary', () => {
  const lines = [
    line('salaire-alex', { kind: 'income', amount: 2650, owner: 'alex' }),
    line('salaire-sam', { kind: 'income', amount: 2150, owner: 'sam' }),
    line('loyer', { amount: 1250, split: 'income' }),
    line('courses', { amount: 450, split: 'custom', firstShare: 0.6 }),
    line('energie', { amount: 85, split: 'equal' }),
    line('telephone', { amount: 15, owner: 'alex' }),
    line('livret', { kind: 'saving', amount: 180, owner: 'alex' }),
  ];

  it('calcule la part de chacun et ce qui reste', () => {
    const summary = budgetSummary(lines, people);
    // Loyer au prorata (2650 / 4800 = 55,2 %) : 690,10 € pour Alex, 559,90 € pour Sam, au centime près.
    expect(summary.people).toEqual([
      { personId: 'alex', income: 2650, sharedExpenses: 1002.6, personalExpenses: 15, savings: 180, remaining: 1452.4 },
      { personId: 'sam', income: 2150, sharedExpenses: 782.4, personalExpenses: 0, savings: 0, remaining: 1367.6 },
    ]);
    expect(summary.household).toEqual({
      income: 4800,
      sharedExpenses: 1785,
      personalExpenses: 15,
      savings: 180,
      remaining: 2820,
    });
    expect(summary.unassignedLines).toBe(0);
  });

  it('retrouve le total du foyer en additionnant les personnes', () => {
    const summary = budgetSummary(lines, people);
    const remaining = summary.people.reduce((sum, person) => sum + person.remaining, 0);
    expect(Math.round(remaining * 100)).toBe(Math.round(summary.household.remaining * 100));
  });

  it('signale un budget qui dépasse les revenus par un reste négatif', () => {
    const summary = budgetSummary([salaries[1]!, line('loyer', { amount: 2500, owner: 'sam' })], people);
    expect(summary.people[1]?.remaining).toBe(-500);
  });

  it('compte pour le foyer seulement une ligne d’une personne inconnue', () => {
    const summary = budgetSummary([...salaries, line('vieux', { amount: 100, owner: 'qui' })], people);
    expect(summary.unassignedLines).toBe(1);
    expect(summary.household.personalExpenses).toBe(100);
    expect(summary.people.map((person) => person.personalExpenses)).toEqual([0, 0]);
  });

  it('partage un revenu ou une épargne commune comme une dépense commune', () => {
    const summary = budgetSummary(
      [line('aide', { kind: 'income', amount: 200 }), line('vacances', { kind: 'saving', amount: 100 })],
      people,
    );
    expect(summary.people.map((person) => [person.income, person.savings])).toEqual([
      [100, 50],
      [100, 50],
    ]);
  });

  it('renvoie des zéros pour un budget vide', () => {
    const summary = budgetSummary([], people);
    expect(summary.household).toEqual({ income: 0, sharedExpenses: 0, personalExpenses: 0, savings: 0, remaining: 0 });
    expect(summary.incomeShares).toBeNull();
  });
});

describe('savingsRate', () => {
  it('donne la part des revenus mise de côté', () => {
    expect(savingsRate({ income: 2000, sharedExpenses: 0, personalExpenses: 0, savings: 300, remaining: 1700 })).toBe(
      0.15,
    );
  });

  it('renvoie null sans revenu', () => {
    expect(savingsRate({ income: 0, sharedExpenses: 0, personalExpenses: 0, savings: 300, remaining: -300 })).toBeNull();
  });
});

describe('épargne prévue portée par les comptes', () => {
  const people = [
    { id: 'p1', name: 'Alex' },
    { id: 'p2', name: 'Sam' },
  ];
  const accounts: Account[] = [
    { id: 'la', name: 'Livret A', type: 'savings', ownerId: 'p1', monthlyContribution: 200 },
    { id: 'pea', name: 'PEA', type: 'pea', ownerId: 'p2', monthlyContribution: 150 },
    { id: 'cc', name: 'Compte courant', type: 'current', ownerId: 'p2' },
    { id: 'old', name: 'Ancien livret', type: 'savings', ownerId: 'p1', monthlyContribution: 50, closedFrom: '2026-06' },
  ];
  const salary: BudgetLine = { id: 'b1', kind: 'income', label: 'Salaire', amount: 2000, owner: 'p1', split: 'equal', firstShare: 0.5 };

  it('fait une ligne par compte ouvert avec un versement, au nom de son titulaire', () => {
    expect(accountSavingLines(accounts, '2026-12')).toEqual([
      { id: 'compte:la', kind: 'saving', label: 'Livret A', amount: 200, owner: 'p1', split: 'equal', firstShare: 0.5 },
      { id: 'compte:pea', kind: 'saving', label: 'PEA', amount: 150, owner: 'p2', split: 'equal', firstShare: 0.5 },
    ]);
    // Avant sa clôture, l'ancien livret comptait encore.
    expect(accountSavingLines(accounts, '2026-05').map((line) => line.id)).toContain('compte:old');
  });

  it('compte les versements dans l’épargne prévue et le reste libre', () => {
    const summary = budgetSummary(budgetLines({ budget: [salary], accounts }, '2026-12'), people);
    expect(summary.household).toMatchObject({ income: 2000, savings: 350, remaining: 1650 });
    expect(summary.people.map((person) => person.savings)).toEqual([200, 150]);
  });

  it('garde les anciennes lignes d’épargne tant qu’elles ne sont pas réglées', () => {
    const legacy: BudgetLine = { id: 'b2', kind: 'saving', label: 'PEE', amount: 100, owner: 'p1', split: 'equal', firstShare: 0.5 };
    expect(legacySavings({ budget: [salary, legacy], accounts }, '2026-12')).toEqual([{ line: legacy, coveredBy: null }]);
    const summary = budgetSummary(budgetLines({ budget: [salary, legacy], accounts }, '2026-12'), people);
    expect(summary.household.savings).toBe(450);
  });

  it('ne compte pas deux fois une ligne qui double le versement d’un compte', () => {
    // Même titulaire, même nom (aux majuscules, accents et espaces près) : c'est le même versement.
    const twin: BudgetLine = { id: 'b3', kind: 'saving', label: ' livret  a ', amount: 400, owner: 'p1', split: 'equal', firstShare: 0.5 };
    const [found] = legacySavings({ budget: [twin], accounts }, '2026-12');
    expect(found?.coveredBy?.id).toBe('la');
    expect(budgetSummary(budgetLines({ budget: [salary, twin], accounts }, '2026-12'), people).household.savings).toBe(350);
    // Autre titulaire : ce n'est pas le même compte, la ligne compte.
    const other = { ...twin, owner: 'p2' };
    expect(budgetSummary(budgetLines({ budget: [salary, other], accounts }, '2026-12'), people).household.savings).toBe(750);
    // Compte sans versement : la ligne compte encore.
    const noContribution = accounts.map((account) => (account.id === 'la' ? { ...account, monthlyContribution: undefined } : account));
    expect(legacySavings({ budget: [twin], accounts: noContribution }, '2026-12')[0]?.coveredBy).toBeNull();
  });
});
