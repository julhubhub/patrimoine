import { describe, expect, it } from 'vitest';
import {
  accountRowsAt,
  availabilityOf,
  groupByType,
  isClosedAt,
  isLocked,
  liquidityOf,
  latestMonth,
  missingMonths,
  previousRecordedMonth,
  recordedMonths,
  netWorthSeries,
  seriesForPeriod,
  summarize,
  variationBetween,
  type SeriesPoint,
} from './networth';
import { addMonths, monthRange } from './month';
import type { Account, Household } from './types';

// Petit foyer fictif : 2 personnes, 4 comptes, 3 mois de relevés.
const household: Household = {
  people: [
    { id: 'p1', name: 'Alex' },
    { id: 'p2', name: 'Sam' },
  ],
  accounts: [
    { id: 'a1', name: 'Livret A', type: 'savings', ownerId: 'p1' },
    { id: 'a2', name: 'PEE', type: 'employee_savings', ownerId: 'p1', lockedUntil: '2026-03-01' },
    { id: 'b1', name: 'Compte courant', type: 'current', ownerId: 'p2' },
    { id: 'b2', name: 'PEA', type: 'pea', ownerId: 'p2' },
  ],
  snapshots: [
    { accountId: 'a1', month: '2026-01', balance: 1000 },
    { accountId: 'a1', month: '2026-02', balance: 1200 },
    { accountId: 'a1', month: '2026-03', balance: 1500 },
    { accountId: 'a2', month: '2026-01', balance: 2000 },
    { accountId: 'a2', month: '2026-02', balance: 2100 },
    // a2 n'a pas de relevé en mars : on reprend 2 100 €.
    { accountId: 'b1', month: '2026-02', balance: -100 },
    { accountId: 'b1', month: '2026-03', balance: 300 },
    // b2 est ouvert en mars.
    { accountId: 'b2', month: '2026-03', balance: 500 },
  ],
};

const empty: Household = { people: household.people, accounts: [], snapshots: [] };

describe('latestMonth', () => {
  it('trouve le mois du dernier bilan', () => {
    expect(latestMonth(household)).toBe('2026-03');
  });

  it('renvoie null s’il n’y a aucun relevé', () => {
    expect(latestMonth(empty)).toBeNull();
  });
});

describe('accountRowsAt', () => {
  it('reprend le dernier solde connu et le signale comme non mis à jour', () => {
    const rows = accountRowsAt(household, '2026-03');
    const pee = rows.find((row) => row.account.id === 'a2');
    expect(pee).toMatchObject({ balance: 2100, asOf: '2026-02', isStale: true, monthChange: 0 });
    const livret = rows.find((row) => row.account.id === 'a1');
    expect(livret).toMatchObject({ balance: 1500, asOf: '2026-03', isStale: false, monthChange: 300 });
  });

  it('ignore les comptes pas encore ouverts et marque les nouveaux', () => {
    expect(accountRowsAt(household, '2026-01').map((row) => row.account.id)).toEqual(['a1', 'a2']);
    const pea = accountRowsAt(household, '2026-03').find((row) => row.account.id === 'b2');
    expect(pea?.monthChange).toBeNull();
  });

  it('filtre les comptes d’une personne', () => {
    expect(accountRowsAt(household, '2026-02', 'p2').map((row) => row.balance)).toEqual([-100]);
  });

  it('garde la dernière saisie si un mois a été saisi deux fois', () => {
    const corrected: Household = {
      ...household,
      snapshots: [...household.snapshots, { accountId: 'a1', month: '2026-03', balance: 1600 }],
    };
    expect(accountRowsAt(corrected, '2026-03', 'p1').find((row) => row.account.id === 'a1')?.balance).toBe(1600);
  });
});

describe('netWorthSeries', () => {
  it('additionne les comptes chaque mois', () => {
    expect(netWorthSeries(household)).toEqual([
      { month: '2026-01', total: 3000 },
      { month: '2026-02', total: 3200 },
      { month: '2026-03', total: 4400 },
    ]);
  });

  it('commence au premier relevé de la personne choisie', () => {
    expect(netWorthSeries(household, 'p2')).toEqual([
      { month: '2026-02', total: -100 },
      { month: '2026-03', total: 800 },
    ]);
  });

  it('est vide pour une personne sans compte ou un foyer sans relevé', () => {
    expect(netWorthSeries(household, 'inconnu')).toEqual([]);
    expect(netWorthSeries(empty)).toEqual([]);
  });
});

describe('seriesForPeriod', () => {
  const months = monthRange('2025-01', '2026-03');
  const long: SeriesPoint[] = months.map((month, i) => ({ month, total: i * 100 }));

  it('« 1 an » garde le mois de départ et les 12 mois suivants', () => {
    const year = seriesForPeriod(long, 'year');
    expect(year).toHaveLength(13);
    expect(year[0]?.month).toBe(addMonths('2026-03', -12));
    expect(year.at(-1)?.month).toBe('2026-03');
  });

  it('« Tout » garde tout l’historique', () => {
    expect(seriesForPeriod(long, 'all')).toHaveLength(months.length);
  });
});

describe('variationBetween', () => {
  const series = netWorthSeries(household);

  it('calcule la différence en euros et en proportion', () => {
    expect(variationBetween(series, '2026-02', '2026-03')).toEqual({ amount: 1200, ratio: 0.375 });
  });

  it('renvoie null si un mois manque', () => {
    expect(variationBetween(series, '2025-03', '2026-03')).toBeNull();
  });

  it('ne donne pas de pourcentage depuis zéro', () => {
    const fromZero: SeriesPoint[] = [
      { month: '2026-01', total: 0 },
      { month: '2026-02', total: 100 },
    ];
    expect(variationBetween(fromZero, '2026-01', '2026-02')).toEqual({ amount: 100, ratio: null });
  });

  it('compte une remontée depuis un solde négatif comme une hausse', () => {
    const variation = variationBetween(netWorthSeries(household, 'p2'), '2026-02', '2026-03');
    expect(variation).toEqual({ amount: 900, ratio: 9 });
  });
});

describe('groupByType', () => {
  it('trie les familles de la plus grosse à la plus petite, avec leur part', () => {
    const groups = groupByType(accountRowsAt(household, '2026-03'));
    expect(groups.map((group) => group.type)).toEqual(['employee_savings', 'savings', 'pea', 'current']);
    expect(groups[0]?.share).toBeCloseTo(2100 / 4400);
    expect(groups.reduce((sum, group) => sum + group.share, 0)).toBeCloseTo(1);
  });

  it('calcule les parts sur les familles positives seulement', () => {
    const groups = groupByType(accountRowsAt(household, '2026-02'));
    const current = groups.find((group) => group.type === 'current');
    expect(current).toMatchObject({ total: -100, share: 0 });
    expect(groups.find((group) => group.type === 'savings')?.share).toBeCloseTo(1200 / 3300);
  });
});

describe('liquidityOf, isLocked et availabilityOf', () => {
  const pee = household.accounts[1]!;
  const account = (type: Account['type'], extra: Partial<Account> = {}): Account => ({
    id: 'x',
    name: 'Compte',
    type,
    ownerId: 'p1',
    ...extra,
  });

  it('donne à chaque type de compte son niveau par défaut', () => {
    expect(liquidityOf(account('savings'), '2026-03')).toBe('available');
    expect(liquidityOf(account('current'), '2026-03')).toBe('available');
    expect(liquidityOf(account('pea'), '2026-03')).toBe('mobilizable');
    expect(liquidityOf(account('life_insurance'), '2026-03')).toBe('mobilizable');
    expect(liquidityOf(account('employee_savings'), '2026-03')).toBe('locked');
    expect(liquidityOf(account('retirement'), '2026-03')).toBe('locked');
    // Une caution, un dépôt de garantie : rangés dans « Autre », bloqués par défaut.
    expect(liquidityOf(account('other'), '2026-03')).toBe('locked');
  });

  it('laisse le choix fait dans les Réglages l’emporter sur le type', () => {
    expect(liquidityOf(account('other', { liquidity: 'available' }), '2026-03')).toBe('available');
    expect(liquidityOf(account('savings', { liquidity: 'mobilizable' }), '2026-03')).toBe('mobilizable');
  });

  it('bloque toujours un compte dont la date de déblocage est à venir', () => {
    const chosen = account('savings', { liquidity: 'available', lockedUntil: '2027-06-01' });
    expect(liquidityOf(chosen, '2027-05')).toBe('locked');
    expect(liquidityOf(chosen, '2027-06')).toBe('available');
  });

  it('rend mobilisable un compte bloqué par nature une fois sa date passée', () => {
    expect(liquidityOf(pee, '2026-02')).toBe('locked');
    expect(liquidityOf(pee, '2026-03')).toBe('mobilizable');
    expect(isLocked(pee, '2026-02')).toBe(true);
    expect(isLocked(pee, '2026-03')).toBe(false);
  });

  it('répartit l’argent entre disponible, mobilisable et bloqué', () => {
    expect(availabilityOf(accountRowsAt(household, '2026-02'), '2026-02')).toEqual({
      available: 1100,
      mobilizable: 0,
      locked: 2100,
      nextUnlock: '2026-03-01',
    });
    // En mars, le PEE est débloqué (mobilisable) et le PEA est ouvert (mobilisable).
    expect(availabilityOf(accountRowsAt(household, '2026-03'), '2026-03')).toEqual({
      available: 1800,
      mobilizable: 2600,
      locked: 0,
      nextUnlock: null,
    });
  });

  it('donne la date de déblocage la plus proche', () => {
    const twoLocks: Household = {
      ...household,
      accounts: household.accounts.map((item) =>
        item.id === 'a1' ? { ...item, lockedUntil: '2027-06-01' } : item,
      ),
    };
    expect(availabilityOf(accountRowsAt(twoLocks, '2026-02'), '2026-02')).toEqual({
      available: -100,
      mobilizable: 0,
      locked: 3300,
      nextUnlock: '2026-03-01',
    });
  });

  it('bloque l’épargne retraite sans date jusqu’à la retraite', () => {
    const per = { id: 'r1', name: 'PER', type: 'retirement' as const, ownerId: 'p1' };
    expect(isLocked(per, '2026-03')).toBe(true);
    // Avec une date passée, l'épargne retraite devient mobilisable.
    expect(liquidityOf({ ...per, lockedUntil: '2026-01-01' }, '2026-03')).toBe('mobilizable');
    const withPer: Household = {
      ...household,
      accounts: [...household.accounts, per],
      snapshots: [...household.snapshots, { accountId: 'r1', month: '2026-03', balance: 700 }],
    };
    // Bloqué, mais sans date de déblocage à annoncer.
    expect(availabilityOf(accountRowsAt(withPer, '2026-03'), '2026-03')).toEqual({
      available: 1800,
      mobilizable: 2600,
      locked: 700,
      nextUnlock: null,
    });
  });
});

describe('isClosedAt', () => {
  const closed: Household = {
    ...household,
    accounts: household.accounts.map((account) =>
      account.id === 'a2' ? { ...account, closedFrom: '2026-03' } : account,
    ),
  };

  it('compte le compte jusqu’au mois précédant sa clôture', () => {
    expect(isClosedAt(closed.accounts[1]!, '2026-02')).toBe(false);
    expect(isClosedAt(closed.accounts[1]!, '2026-03')).toBe(true);
    expect(accountRowsAt(closed, '2026-02').map((row) => row.account.id)).toContain('a2');
  });

  it('ne reprend plus son dernier solde après la clôture', () => {
    expect(accountRowsAt(closed, '2026-03').map((row) => row.account.id)).not.toContain('a2');
    expect(netWorthSeries(closed).at(-1)).toEqual({ month: '2026-03', total: 2300 });
  });
});

describe('summarize', () => {
  it('rassemble les chiffres du tableau de bord', () => {
    const summary = summarize(household);
    expect(summary).not.toBeNull();
    expect(summary?.month).toBe('2026-03');
    expect(summary?.total).toBe(4400);
    expect(summary?.series.at(-1)?.total).toBe(summary?.total);
    expect(summary?.changes.sincePrevious).toEqual({ amount: 1200, ratio: 0.375 });
    expect(summary?.changes.year).toBeNull();
    expect(summary?.changes.sinceStart?.amount).toBe(1400);
    expect(summary?.changes.sinceStart?.ratio).toBeCloseTo(1400 / 3000);
    expect(summary?.owners.map((owner) => [owner.person.name, owner.total])).toEqual([
      ['Alex', 3600],
      ['Sam', 800],
    ]);
    expect(summary?.staleCount).toBe(1);
  });

  it('renvoie null pour un foyer sans relevé', () => {
    expect(summarize(empty)).toBeNull();
  });

  it('donne un résumé vide pour une personne sans compte', () => {
    const summary = summarize(household, 'inconnu');
    expect(summary).toMatchObject({ total: 0, series: [], groups: [], staleCount: 0 });
    expect(summary?.changes).toEqual({ sincePrevious: null, year: null, sinceStart: null });
  });
});

// Foyer fictif dont un mois n'a pas de bilan : septembre, puis novembre (octobre manque).
const withGap: Household = {
  people: household.people,
  accounts: [
    { id: 'a1', name: 'Livret A', type: 'savings', ownerId: 'p1' },
    { id: 'a2', name: 'PEE', type: 'employee_savings', ownerId: 'p1' },
  ],
  snapshots: [
    { accountId: 'a1', month: '2026-08', balance: 900 },
    { accountId: 'a1', month: '2026-09', balance: 1000 },
    { accountId: 'a2', month: '2026-09', balance: 3000 },
    { accountId: 'a1', month: '2026-11', balance: 600 },
    { accountId: 'a2', month: '2026-11', balance: 3500 },
  ],
};

describe('mois sans bilan', () => {
  it('liste les mois qui ont un bilan', () => {
    expect(recordedMonths(withGap)).toEqual(['2026-08', '2026-09', '2026-11']);
  });

  it('prend le dernier bilan existant comme bilan précédent', () => {
    expect(previousRecordedMonth(withGap, '2026-11')).toBe('2026-09');
    expect(previousRecordedMonth(withGap, '2026-09')).toBe('2026-08');
    expect(previousRecordedMonth(withGap, '2026-08')).toBeNull();
  });

  it('compare chaque compte au bilan précédent, pas au mois sans bilan', () => {
    const rows = accountRowsAt(withGap, '2026-11');
    expect(rows.map((row) => [row.account.id, row.monthChange])).toEqual([
      ['a1', -400],
      ['a2', 500],
    ]);
  });

  it('donne la variation depuis le bilan précédent et signale le mois manquant', () => {
    const summary = summarize(withGap);
    expect(summary?.previousMonth).toBe('2026-09');
    expect(summary?.changes.sincePrevious).toEqual({ amount: 100, ratio: 0.025 });
    expect(summary?.missingMonths).toEqual(['2026-10']);
  });

  it('ne signale que les trous des 12 derniers mois', () => {
    const old: Household = {
      ...withGap,
      snapshots: [
        { accountId: 'a1', month: '2024-01', balance: 100 },
        { accountId: 'a1', month: '2026-11', balance: 600 },
        { accountId: 'a1', month: '2026-10', balance: 500 },
      ],
    };
    expect(missingMonths(old, '2026-11')).toEqual(monthRange('2025-11', '2026-09'));
    expect(missingMonths(household, '2026-03')).toEqual([]);
  });
});
