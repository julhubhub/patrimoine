import { describe, expect, it } from 'vitest';
import type { AccountAmount, EmployerStockFinding, PeaFinding } from '../../domain/advice';
import type { Account, Person } from '../../domain/types';
import { adviceCard, missingCard, ruleExplanations } from './adviceText';

// Données fictives.
const alex: Person = { id: 'alex', name: 'Alex', birthYear: 1999 };
const sam: Person = { id: 'sam', name: 'Sam', birthYear: 2000 };
const people = [alex, sam];

function amount(id: string, ownerId: string, balance: number, extra: Partial<Account> = {}): AccountAmount {
  return { account: { id, name: extra.name ?? id, type: 'savings', ownerId, ...extra }, balance };
}

// Intl écrit les milliers avec une espace fine insécable et « € » après une espace insécable : on les normalise.
function plain(text: string | null): string {
  return (text ?? '').replace(/[  ]/g, ' ');
}

const plan = amount('a-plan', 'alex', 8000, { name: 'Plan d’actions', type: 'employee_savings', employerStock: true });

function employer(changes: Partial<EmployerStockFinding>): EmployerStockFinding {
  return {
    topic: 'employer-stock',
    tone: 'watch',
    status: 'high',
    accounts: [plan],
    total: 8000,
    share: 8000 / 30000,
    available: 0,
    nextUnlock: '2029-03-01',
    ...changes,
  };
}

function pea(changes: Partial<PeaFinding>): PeaFinding {
  return {
    topic: 'pea',
    tone: 'act',
    withoutPea: [alex],
    holders: [{ person: sam, balance: 2000, monthly: 100 }],
    emergencyReady: true,
    maxAge: 27,
    risk: 'balanced',
    ...changes,
  };
}

describe('adviceCard', () => {
  it('chiffre l’épargne de précaution, avec la part de chacun', () => {
    const card = adviceCard(
      {
        topic: 'emergency',
        tone: 'watch',
        status: 'surplus',
        monthlyExpenses: 1500,
        targetMonths: 4,
        target: 6000,
        fund: 15500,
        accounts: [amount('s-ldds', 'sam', 5500), amount('a-la', 'alex', 10000)],
        coveredMonths: 15500 / 1500,
        gap: 9500,
        suggestedMonthly: 790,
      },
      people,
    );
    expect(card.title).toBe('Des livrets au-delà de la précaution');
    expect(plain(card.facts)).toBe(
      'Vos livrets disponibles totalisent 15 500 € (Alex : 10 000 €, Sam : 5 500 €), soit 10,3 mois de dépenses : 9 500 € de plus que votre objectif de 4 mois (6 000 €).',
    );
    expect(plain(card.action)).toContain('Gardez 6 000 € sur les livrets.');
    expect(plain(card.action)).toContain('par exemple 790 € par mois pendant un an');
  });

  it('ne détaille pas les livrets d’une seule personne', () => {
    const card = adviceCard(
      {
        topic: 'emergency',
        tone: 'act',
        status: 'below',
        monthlyExpenses: 1000,
        targetMonths: 3,
        target: 3000,
        fund: 1500,
        accounts: [amount('a-la', 'alex', 1500)],
        coveredMonths: 1.5,
        gap: 1500,
        suggestedMonthly: null,
      },
      people,
    );
    expect(plain(card.facts)).toBe(
      'Vos livrets disponibles totalisent 1 500 €, soit 1,5 mois de dépenses, pour un objectif de 3 mois (3 000 €). Il manque 1 500 €.',
    );
  });

  it('explique un budget en déficit, avec un lien vers le budget', () => {
    const card = adviceCard(
      {
        topic: 'budget',
        tone: 'act',
        status: 'over',
        income: 5000,
        expenses: 5000,
        savings: 600,
        remaining: -600,
        savingsRate: 0.12,
      },
      people,
    );
    expect(plain(card.facts)).toBe(
      'Chaque mois, les dépenses (5 000 €) et l’épargne prévue (600 €) dépassent vos revenus (5 000 €) de 600 €.',
    );
    expect(card.link).toEqual({ page: 'budget', label: 'Ouvrir le budget' });
  });

  it('cite les mois de l’épargne réelle', () => {
    const card = adviceCard(
      {
        topic: 'savings-trend',
        tone: 'act',
        status: 'negative',
        months: [
          { month: '2026-09', saved: 750 },
          { month: '2026-10', saved: 650 },
          { month: '2026-11', saved: -2300 },
        ],
        average: -300,
        planned: 600,
      },
      people,
    );
    expect(plain(card.facts)).toBe(
      'Sur les 3 derniers bilans, vos comptes ont baissé de 300 € par mois en moyenne, hors effet des marchés (septembre : 750 €, octobre : 650 €, novembre : -2 300 €).',
    );
  });

  it('nomme la personne dont le compte courant déborde', () => {
    const card = adviceCard(
      {
        topic: 'current-account',
        tone: 'watch',
        person: alex,
        accounts: [amount('a-cc', 'alex', 5000, { type: 'current' })],
        balance: 5000,
        threshold: 3900,
        excess: 1100,
      },
      people,
    );
    expect(card.title).toBe('De l’argent qui dort sur le compte courant d’Alex');
    expect(plain(card.facts)).toBe(
      '5 000 € en fin de mois : 1 100 € de plus qu’un mois de revenus et un mois de dépenses (3 900 €).',
    );
  });

  describe('PEA', () => {
    it('propose d’ouvrir un PEA à qui n’en a pas, avec l’horizon lié à l’âge', () => {
      const card = adviceCard(pea({}), people);
      expect(card.title).toBe('Ouvrir un PEA pour Alex');
      expect(card.facts).toBe('Alex n’a pas de PEA. Sam en a un.');
      expect(card.why).toContain('À moins de 30 ans');
      expect(card.action).toMatch(/^Ouvrez-le chez un courtier en ligne/);
    });

    it('s’adresse aux deux quand personne n’a de PEA, et attend la précaution', () => {
      const card = adviceCard(
        pea({ withoutPea: [alex, sam], holders: [], emergencyReady: false, risk: 'prudent', maxAge: null }),
        people,
      );
      expect(card.title).toBe('Ouvrir un PEA chacun');
      expect(card.facts).toBe('Alex et Sam n’ont pas de PEA.');
      expect(card.why).not.toContain('ans, votre horizon');
      expect(plain(card.action)).toBe(
        'Ouvrez-en un chacun avec un petit versement pour prendre date, puis investissez davantage une fois l’épargne de précaution complète. Profil prudent : commencez par de petits montants, car la bourse peut perdre 30 % ou plus certaines années.',
      );
    });

    it('félicite quand chacun a son PEA', () => {
      const card = adviceCard(
        pea({
          tone: 'good',
          withoutPea: [],
          holders: [
            { person: alex, balance: 0, monthly: 0 },
            { person: sam, balance: 2000, monthly: 100 },
          ],
        }),
        people,
      );
      expect(card.title).toBe('Chacun a son PEA');
      expect(plain(card.facts)).toBe('Alex : 0 € ; Sam : 2 000 €, 100 € par mois prévus.');
      expect(card.action).toBeNull();
    });
  });

  describe('actions de l’employeur', () => {
    it('donne la part du patrimoine et la date de déblocage', () => {
      const card = adviceCard(employer({}), people);
      expect(plain(card.facts)).toBe(
        'Plan d’actions (Alex) : 8 000 €, soit 27 % de votre patrimoine. Bloqué jusqu’en mars 2029.',
      );
      expect(card.action).toMatch(/^À chaque déblocage \(le prochain en mars 2029\), envisagez/);
    });

    it('distingue la partie déjà disponible', () => {
      const partly = adviceCard(employer({ available: 3000 }), people);
      expect(plain(partly.facts)).toContain('Dont 3 000 € disponibles ; le reste se débloque à partir de mars 2029.');
      expect(partly.action).toMatch(/^Une partie est disponible/);
      const free = adviceCard(employer({ available: 8000, nextUnlock: null }), people);
      expect(free.facts).toContain('Disponible dès maintenant.');
    });
  });

  it('compare les cryptomonnaies au repère du profil', () => {
    const card = adviceCard(
      {
        topic: 'crypto',
        tone: 'good',
        status: 'ok',
        accounts: [amount('a-btc', 'alex', 1000, { type: 'crypto' })],
        total: 1000,
        share: 1000 / 30000,
        limit: 0.05,
        risk: 'balanced',
      },
      people,
    );
    expect(plain(card.facts)).toBe('1 000 €, soit 3 % de votre patrimoine (repère pour un profil équilibré : 5 % au plus).');
  });
});

describe('missingCard', () => {
  it('nomme les personnes sans année de naissance', () => {
    expect(missingCard({ topic: 'birth-year', people: [alex, sam] })).toEqual({
      key: 'birth-year',
      text: 'Indiquez l’année de naissance d’Alex et Sam : l’horizon de placement en dépend.',
      link: { page: 'reglages', label: 'Ouvrir les Réglages' },
    });
  });
});

describe('ruleExplanations', () => {
  it('reprend les seuils des règles et le profil du foyer', () => {
    const rules = ruleExplanations({ risk: 'prudent', emergencyMonths: 4, notes: '' }).map(plain);
    expect(rules[0]).toContain('comparés à 4 mois de dépenses du budget');
    expect(rules[0]).toContain('Au-delà de 1,5 fois cet objectif');
    expect(rules.at(-2)).toContain('2 % du patrimoine pour un profil prudent, 5 % pour un profil équilibré et 10 % pour un profil dynamique (le vôtre : prudent)');
  });
});
