import { describe, expect, it } from 'vitest';
import {
  buildMonthRecord,
  checkinLines,
  defaultCheckinMonth,
  monthBreakdown,
  personDoneAt,
  previousBalance,
  withMonthRecord,
  withPersonDone,
} from './checkin';
import type { Account, MonthRecord } from './types';

const accounts: Account[] = [
  { id: 'cc', name: 'Compte courant', type: 'current', ownerId: 'a' },
  { id: 'la', name: 'Livret A', type: 'savings', ownerId: 'a' },
  { id: 'pea', name: 'PEA', type: 'pea', ownerId: 'b', monthlyContribution: 150 },
  { id: 'old', name: 'Ancien livret', type: 'savings', ownerId: 'b', closedFrom: '2026-11' },
];

const months: MonthRecord[] = [
  { month: '2026-09', balances: { cc: 1000, la: 5000, pea: 2000, old: 300 }, savedAt: '', source: 'import' },
  {
    month: '2026-10',
    balances: { cc: 1200, la: 5100, pea: 2250, old: 300 },
    contributions: { pea: 200 },
    savedAt: '',
    source: 'checkin',
  },
];

function line(month: string, accountId: string) {
  return checkinLines(accounts, months, month).find((item) => item.account.id === accountId);
}

describe('defaultCheckinMonth', () => {
  it('propose le mois précédent jusqu’au 24, le mois en cours à partir du 25', () => {
    expect(defaultCheckinMonth(new Date(2026, 11, 7))).toBe('2026-11');
    expect(defaultCheckinMonth(new Date(2026, 11, 24))).toBe('2026-11');
    expect(defaultCheckinMonth(new Date(2026, 11, 25))).toBe('2026-12');
  });

  it('passe à l’année précédente en janvier', () => {
    expect(defaultCheckinMonth(new Date(2027, 0, 3))).toBe('2026-12');
  });
});

describe('previousBalance', () => {
  it('prend le dernier solde connu avant le mois, mois exclu', () => {
    expect(previousBalance(months, 'pea', '2026-11')).toEqual({ month: '2026-10', amount: 2250 });
    expect(previousBalance(months, 'pea', '2026-10')).toEqual({ month: '2026-09', amount: 2000 });
    expect(previousBalance(months, 'pea', '2026-09')).toBeNull();
  });

  it('ignore les noms hérités des objets', () => {
    expect(previousBalance(months, 'constructor', '2027-01')).toBeNull();
  });
});

describe('checkinLines', () => {
  it('nouveau bilan : soldes du mois précédent, versements prévus des placements', () => {
    const lines = checkinLines(accounts, months, '2026-11');
    // Le livret clôturé en novembre n'apparaît plus.
    expect(lines.map((item) => item.account.id)).toEqual(['cc', 'la', 'pea']);
    expect(line('2026-11', 'cc')).toMatchObject({
      balance: 1200,
      previous: { month: '2026-10', amount: 1200 },
      invested: false,
      contribution: null,
    });
    // Un placement bouge chaque mois : sa case reste vide, sa valeur précédente sert de repère.
    expect(line('2026-11', 'pea')).toMatchObject({
      balance: null,
      previous: { month: '2026-10', amount: 2250 },
      invested: true,
      contribution: 150,
    });
  });

  it('bilan déjà enregistré : reprend les valeurs saisies, sans inventer de versement', () => {
    expect(line('2026-10', 'pea')).toMatchObject({
      balance: 2250,
      previous: { month: '2026-09', amount: 2000 },
      contribution: 200,
    });
    // Mois importé de l'Excel : versement inconnu, la case reste vide.
    expect(line('2026-09', 'pea')).toMatchObject({ balance: 2000, contribution: null });
  });

  it('compte jamais renseigné : case vide', () => {
    const fresh: Account = { id: 'av', name: 'Assurance-vie', type: 'life_insurance', ownerId: 'a' };
    const [item] = checkinLines([fresh], months, '2026-11');
    expect(item).toMatchObject({ balance: null, previous: null, invested: true, contribution: null });
  });
});

describe('buildMonthRecord', () => {
  it('garde les soldes renseignés et leurs versements', () => {
    const record = buildMonthRecord(
      '2026-11',
      [
        { accountId: 'cc', balance: 1100, contribution: null },
        { accountId: 'la', balance: null, contribution: null },
        { accountId: 'pea', balance: 2500, contribution: 150 },
      ],
      '2026-12-07T10:00:00.000Z',
    );
    expect(record).toEqual({
      month: '2026-11',
      balances: { cc: 1100, pea: 2500 },
      contributions: { pea: 150 },
      savedAt: '2026-12-07T10:00:00.000Z',
      source: 'checkin',
    });
  });

  it('sans aucun versement, n’écrit pas de liste de versements', () => {
    const record = buildMonthRecord('2026-11', [{ accountId: 'cc', balance: 1100, contribution: null }], 'now');
    expect(record.contributions).toBeUndefined();
  });

  it('garde ce qui était enregistré pour les comptes absents du formulaire', () => {
    const existing = months[1];
    const record = buildMonthRecord(
      '2026-10',
      [
        { accountId: 'cc', balance: 1250, contribution: null },
        { accountId: 'pea', balance: 2250, contribution: 210 },
      ],
      'now',
      existing,
    );
    expect(record.balances).toEqual({ cc: 1250, la: 5100, pea: 2250, old: 300 });
    expect(record.contributions).toEqual({ pea: 210 });
  });
});

describe('withMonthRecord', () => {
  it('remplace le bilan du mois et garde l’ordre chronologique', () => {
    const draft: MonthRecord = { month: '2026-08', balances: { cc: 900 }, savedAt: '', source: 'checkin' };
    expect(withMonthRecord(months, draft).map((record) => record.month)).toEqual(['2026-08', '2026-09', '2026-10']);
    const replaced = withMonthRecord(months, { ...draft, month: '2026-10' });
    expect(replaced).toHaveLength(2);
    expect(replaced[1]?.balances).toEqual({ cc: 900 });
  });
});

describe('monthBreakdown', () => {
  it('sépare l’argent mis de côté de l’effet des marchés', () => {
    const result = monthBreakdown(accounts, months, '2026-10');
    expect(result.total).toBe(8850);
    expect(result.change).toBe(550);
    // PEA : +250 dont 200 versés, donc +50 de marchés ; le reste (+500) a été mis de côté.
    expect(result.market).toBe(50);
    expect(result.saved).toBe(500);
    expect(result.missingContributions).toEqual([]);
    expect(result.staleAccounts).toEqual([]);
  });

  it('mois sans bilan entre deux : variation depuis le bilan précédent, sans partage', () => {
    // Octobre n'a pas de bilan : novembre se compare à septembre.
    const november: MonthRecord = {
      month: '2026-11',
      balances: { cc: 1100, la: 5300, pea: 2500, old: 300 },
      contributions: { pea: 150 },
      savedAt: '',
      source: 'checkin',
    };
    const result = monthBreakdown(accounts, [months[0]!, november], '2026-11');
    expect(result.since).toBe('2026-09');
    // 8 900 € fin novembre (le livret clôturé en novembre ne compte plus), 8 300 € fin septembre.
    expect(result.change).toBe(600);
    expect(result.gapBlocksSplit).toBe(true);
    expect(result.saved).toBeNull();
    expect(result.market).toBeNull();
  });

  it('mois sans bilan, mais aucun placement n’a bougé : le partage reste possible', () => {
    const november: MonthRecord = { month: '2026-11', balances: { cc: 1100 }, savedAt: '', source: 'checkin' };
    const result = monthBreakdown(accounts, [months[0]!, november], '2026-11');
    expect(result.since).toBe('2026-09');
    expect(result.gapBlocksSplit).toBe(false);
    expect(result.market).toBe(0);
    expect(result.saved).toBe(result.change);
  });

  it('mois suivant direct : le bilan précédent est le mois d’avant', () => {
    expect(monthBreakdown(accounts, months, '2026-10')).toMatchObject({ since: '2026-09', gapBlocksSplit: false });
  });

  it('premier mois : aucune variation connue', () => {
    const result = monthBreakdown(accounts, months, '2026-09');
    expect(result).toMatchObject({ total: 8300, change: null, saved: null, market: null });
  });

  it('versement manquant : pas de partage, et le placement est signalé', () => {
    const november: MonthRecord = {
      month: '2026-11',
      balances: { cc: 1100, la: 5300, pea: 2500 },
      savedAt: '',
      source: 'checkin',
    };
    const result = monthBreakdown(accounts, [...months, november], '2026-11');
    // Le livret clôturé (300 €) sort du total de novembre.
    expect(result.change).toBe(50);
    expect(result.saved).toBeNull();
    expect(result.market).toBeNull();
    expect(result.missingContributions.map((account) => account.id)).toEqual(['pea']);
  });

  it('compte non mis à jour : dernier solde repris, sans effet sur le partage', () => {
    const november: MonthRecord = { month: '2026-11', balances: { cc: 1100 }, savedAt: '', source: 'checkin' };
    const result = monthBreakdown(accounts, [...months, november], '2026-11');
    expect(result.staleAccounts.map((account) => account.id)).toEqual(['la', 'pea']);
    expect(result.missingContributions).toEqual([]);
    expect(result.market).toBe(0);
    expect(result.saved).toBe(-400);
  });

  it('placement ouvert ce mois-ci : il part de 0', () => {
    const fresh: Account = { id: 'av', name: 'Assurance-vie', type: 'life_insurance', ownerId: 'a' };
    const november: MonthRecord = {
      month: '2026-11',
      balances: { cc: 1200, la: 5100, pea: 2250, av: 1010 },
      contributions: { pea: 0, av: 1000 },
      savedAt: '',
      source: 'checkin',
    };
    const result = monthBreakdown([...accounts, fresh], [...months, november], '2026-11');
    expect(result.market).toBe(10);
    // +1 010 € au total, moins les 300 € du livret clôturé ; 10 € viennent des marchés.
    expect(result.change).toBe(710);
    expect(result.saved).toBe(700);
  });
});

describe('parties du bilan', () => {
  const legacy: MonthRecord = { month: '2026-02', balances: { a: 1 }, savedAt: '2026-03-02T10:00:00Z', source: 'checkin' };

  it('compte un ancien bilan comme fait par tout le monde, et un mois importé comme fait par personne', () => {
    expect(personDoneAt(legacy, 'p1')).toBe('2026-03-02T10:00:00Z');
    expect(personDoneAt({ ...legacy, source: 'import' }, 'p1')).toBeNull();
    expect(personDoneAt(undefined, 'p1')).toBeNull();
    expect(personDoneAt({ ...legacy, done: { p2: '2026-03-04T10:00:00Z' } }, 'p1')).toBeNull();
    // « constructor » n'est pas une personne.
    expect(personDoneAt({ ...legacy, done: {} }, 'constructor')).toBeNull();
  });

  it('ajoute la partie validée sans faire perdre aux autres un mois déjà compté', () => {
    const next = withPersonDone(legacy, legacy, 'p1', ['p1', 'p2'], '2026-03-09T10:00:00Z');
    expect(next.done).toEqual({ p1: '2026-03-09T10:00:00Z', p2: '2026-03-02T10:00:00Z' });
    const fresh = withPersonDone(legacy, undefined, 'p2', ['p1', 'p2'], '2026-03-01T10:00:00Z');
    expect(fresh.done).toEqual({ p2: '2026-03-01T10:00:00Z' });
    const second = withPersonDone(fresh, fresh, 'p1', ['p1', 'p2'], '2026-03-03T10:00:00Z');
    expect(second.done).toEqual({ p1: '2026-03-03T10:00:00Z', p2: '2026-03-01T10:00:00Z' });
  });
});
