import { describe, expect, it } from 'vitest';
import type { AccountAmount, EmployerStockFinding, GoalHorizonFinding, PeaFinding } from '../../domain/advice';
import type { GoalProjection } from '../../domain/projection';
import type { Account, Goal, Person } from '../../domain/types';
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

// Projection fictive : 600 € de côté, 150 € par mois, 1 950 € prévus fin août 2027 pour 3 000 € visés.
function projection(goal: Partial<Goal>, changes: Partial<GoalProjection> = {}): GoalProjection {
  return {
    goal: {
      id: 'voyage',
      name: 'Voyage',
      target: 3000,
      targetMonth: '2027-08',
      accountIds: [],
      startAmount: 600,
      monthly: 150,
      annualRate: 0,
      ...goal,
    },
    from: '2026-11',
    accounts: [],
    current: 600,
    progress: 0.2,
    months: 9,
    projected: 1950,
    paidIn: 1950,
    status: 'late',
    requiredMonthly: 267,
    reachMonth: '2028-03',
    series: [],
    ...changes,
  };
}

const precaution = projection(
  { id: 'precaution', name: 'Précaution', target: 15000, targetMonth: '2027-06', monthly: 300 },
  { status: 'reached', current: 15500, progress: 1, requiredMonthly: null, reachMonth: '2026-11' },
);

function horizon(changes: Partial<GoalHorizonFinding>): GoalHorizonFinding {
  return {
    topic: 'goal-horizon',
    tone: 'watch',
    issue: 'market-short',
    projection: projection({ id: 'apport', name: 'Apport', target: 40000, targetMonth: '2030-12' }),
    horizon: 48,
    accounts: [amount('s-pea', 'sam', 2000, { name: 'PEA', type: 'pea' })],
    ...changes,
  };
}

describe('adviceCard pour les objectifs', () => {
  it('chiffre un objectif en retard et propose un versement ou une date', () => {
    const card = adviceCard({ topic: 'goals', tone: 'watch', behind: [projection({})], fine: [] }, people);
    expect(plain(card.title)).toBe('« Voyage » en retard');
    expect(plain(card.facts)).toBe('« Voyage » : 1 950 € prévus fin août 2027, pour 3 000 € visés.');
    expect(plain(card.action)).toBe('« Voyage » : versez 267 € par mois au lieu de 150 €, ou repoussez la date à mars 2028.');
    expect(card.link).toEqual({ page: 'objectifs', label: 'Ouvrir les objectifs' });
  });

  it('regroupe les objectifs à revoir et propose de rediriger le versement d’un objectif atteint', () => {
    const past = projection(
      { id: 'ancien', name: 'Ancien', targetMonth: '2026-09', monthly: 0 },
      { status: 'past', months: 0, projected: 600, requiredMonthly: null, reachMonth: null },
    );
    const never = projection({ monthly: 0 }, { reachMonth: null, requiredMonthly: 267 });
    const card = adviceCard({ topic: 'goals', tone: 'watch', behind: [past, never], fine: [precaution] }, people);
    expect(plain(card.title)).toBe('2 objectifs à revoir');
    expect(plain(card.facts)).toBe(
      '« Ancien » : 600 € réunis sur 3 000 €, et la date visée (septembre 2026) est passée. « Voyage » : 1 950 € prévus fin août 2027, pour 3 000 € visés.',
    );
    expect(plain(card.action)).toBe(
      '« Ancien » : choisissez une nouvelle date ou un autre montant. « Voyage » : versez 267 € par mois, ou revoyez le montant visé. L’objectif « Précaution » est déjà atteint : ses 300 € par mois peuvent aller vers un autre objectif.',
    );
  });

  it('résume des objectifs en bonne voie', () => {
    const onTrack = projection({}, { status: 'on-track', projected: 3150, requiredMonthly: null, reachMonth: '2027-07' });
    const several = adviceCard({ topic: 'goals', tone: 'good', behind: [], fine: [precaution, onTrack, onTrack] }, people);
    expect(several.title).toBe('Objectifs en bonne voie');
    expect(several.facts).toBe('3 objectifs : 1 atteint, 2 en bonne voie au rythme prévu.');
    const one = adviceCard({ topic: 'goals', tone: 'good', behind: [], fine: [onTrack] }, people);
    expect(plain(one.title)).toBe('Objectif en bonne voie');
    expect(plain(one.facts)).toBe('« Voyage » : 3 150 € prévus fin août 2027, pour 3 000 € visés.');
    expect(one.action).toBeNull();
  });

  it('explique la bourse pour un projet proche, avec la règle du PEA', () => {
    const card = adviceCard(horizon({}), people);
    expect(card.key).toBe('goal-horizon-apport');
    expect(plain(card.title)).toBe('« Apport » : de la bourse pour un projet proche');
    expect(plain(card.facts)).toBe('« Apport » est prévu dans 4 ans, et une partie de son argent suit la bourse : PEA (Sam) : 2 000 €.');
    expect(plain(card.why)).toContain('à moins de 5 ans de la date');
    expect(plain(card.why)).toContain('un retrait d’un PEA avant ses 5 ans entraîne aussi sa clôture');
  });

  it('donne la date de déblocage de l’argent encore bloqué', () => {
    const card = adviceCard(
      horizon({
        issue: 'locked',
        accounts: [amount('a-plan', 'alex', 8000, { name: 'Plan d’actions', lockedUntil: '2029-03-01' })],
      }),
      people,
    );
    expect(plain(card.facts)).toBe(
      '« Apport » est prévu fin décembre 2030, mais une partie de son argent sera encore bloquée : Plan d’actions (Alex) : 8 000 €, bloqués jusqu’en mars 2029.',
    );
  });

  it('propose de viser mieux pour un projet lointain placé sans risque', () => {
    const card = adviceCard(
      horizon({ issue: 'safe-long', horizon: 157, accounts: [amount('s-ldds', 'sam', 5500, { name: 'LDDS' })] }),
      people,
    );
    expect(plain(card.facts)).toBe('« Apport » est prévu dans 13 ans et 1 mois, et son argent est placé sans risque : LDDS (Sam) : 5 500 €.');
    expect(plain(card.action)).toContain('dont vous n’aurez pas besoin avant 8 ans');
    // Un objectif « Épargne de précaution » à date lointaine ne doit pas être poussé vers la bourse.
    expect(plain(card.action)).toContain('L’épargne de précaution, elle, reste sur des livrets');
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
    expect(rules.some((rule) => rule.includes('pour un projet à moins de 5 ans'))).toBe(true);
    expect(rules.some((rule) => rule.includes('un projet à 8 ans ou plus'))).toBe(true);
    expect(rules.at(-2)).toContain('2 % du patrimoine pour un profil prudent, 5 % pour un profil équilibré, 10 % pour un profil dynamique et 15 % pour un profil offensif (le vôtre : prudent)');
  });
});
