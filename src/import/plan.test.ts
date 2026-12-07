import { describe, expect, it } from 'vitest';
import type { AppData, MonthRecord } from '../domain/types';
import { parseHistory, type ParsedHistory } from './history';
import { buildImportPlan, NEW_PERSON, NO_PEOPLE, splitAmount, suggestConvention, type ImportPlan } from './plan';

// Données fictives : deux personnes, un compte partagé (sans titulaire), une case vide.
const history: ParsedHistory = parseHistory([
  {
    name: 'Capital',
    rows: [
      ['Personne', 'Organisme', 'Descriptif', 'Versement p/mois', 'Capital janvier 2025', 'Capital Mars 2025', 'Capital avril 2025'],
      ['Alex', 'Banque Nord', 'Livret A', 0, 1000, 1100, 1150],
      ['Alex', 'Assureur Sud', 'Epargne Vie', 100, 2000, 2100, 2250.5],
      [null, null, 'Caution', null, null, 800, 801],
      ['Sam', 'Banque Est', 'Compte Chèque', 0, 500, null, null],
      ['Sam', 'Courtier Ouest', 'Shareplan', null, null, null, 300],
    ],
  },
  { name: 'Shareplan', rows: [['Blocage', 'jusqu’au 01/07/2030']] },
]);

const EMPTY: Pick<AppData, 'settings' | 'accounts' | 'months'> = { settings: null, accounts: [], months: [] };
const MAY_10 = new Date(2025, 4, 10);

/** Les données telles qu'elles seront après l'enregistrement du plan. */
function applyPlan(data: Pick<AppData, 'settings' | 'accounts' | 'months'>, plan: ImportPlan) {
  const months = new Map(data.months.map((record) => [record.month, record]));
  for (const record of plan.months) {
    months.set(record.month, record);
  }
  return {
    settings: plan.settings ?? data.settings,
    accounts: [...data.accounts, ...plan.accounts.filter((item) => item.isNew).map((item) => item.account)],
    months: [...months.values()].sort((a, b) => (a.month < b.month ? -1 : 1)),
  };
}

describe('suggestConvention', () => {
  it('propose « début de mois » quand la dernière colonne nomme le mois en cours avant le 25', () => {
    expect(suggestConvention(history, new Date(2025, 3, 10))).toBe('start');
    expect(suggestConvention(history, new Date(2025, 2, 30))).toBe('start');
    expect(suggestConvention(history, new Date(2025, 3, 26))).toBe('end');
    expect(suggestConvention(history, MAY_10)).toBe('end');
  });
});

describe('splitAmount', () => {
  it('partage au centime près sans perdre de centime', () => {
    expect(splitAmount(801, 2)).toEqual([400.5, 400.5]);
    expect(splitAmount(100.01, 2)).toEqual([50.01, 50]);
    expect(splitAmount(-0.03, 2)).toEqual([-0.02, -0.01]);
    expect(splitAmount(100, 3)).toEqual([33.34, 33.33, 33.33]);
  });
});

describe('buildImportPlan, foyer vide', () => {
  const plan = buildImportPlan(history, EMPTY, { convention: 'start' }, MAY_10);

  it('crée les personnes du fichier', () => {
    expect(plan.settings?.people.map((person) => person.name)).toEqual(['Alex', 'Sam']);
    expect(plan.settings?.profile).toEqual({ risk: 'balanced', emergencyMonths: 4, notes: '' });
    expect(plan.people.every((mapping) => mapping.isNew)).toBe(true);
  });

  it('crée un compte par ligne, et une moitié par personne pour la ligne sans titulaire', () => {
    const [alex, sam] = plan.settings?.people ?? [];
    expect(plan.accounts.map((item) => [item.account.name, item.ownerName, item.account.type])).toEqual([
      ['Livret A', 'Alex', 'savings'],
      ['Epargne Vie', 'Alex', 'life_insurance'],
      ['Caution (moitié)', 'Alex', 'other'],
      ['Caution (moitié)', 'Sam', 'other'],
      ['Compte Chèque', 'Sam', 'current'],
      ['Shareplan', 'Sam', 'employee_savings'],
    ]);
    const vie = plan.accounts[1]?.account;
    expect(vie).toMatchObject({ ownerId: alex?.id, institution: 'Assureur Sud', monthlyContribution: 100 });
    expect(plan.accounts[5]?.account).toMatchObject({
      ownerId: sam?.id,
      lockedUntil: '2030-07-01',
      employerStock: true,
    });
    expect(plan.accounts.every((item) => item.isNew && /^xl-[a-z0-9-]+$/.test(item.account.id))).toBe(true);
    expect(new Set(plan.accounts.map((item) => item.account.id)).size).toBe(6);
  });

  it('range chaque colonne au mois précédent (« début de mois ») et calcule les totaux', () => {
    expect(plan.importedMonths).toEqual(['2024-12', '2025-02', '2025-03']);
    expect(plan.months.map((record) => [record.month, Object.keys(record.balances).length, record.source])).toEqual([
      ['2024-12', 3, 'import'],
      ['2025-02', 4, 'import'],
      ['2025-03', 5, 'import'],
    ]);
    // Le Compte Chèque, vide après décembre, garde son dernier solde (500).
    expect(plan.totals).toEqual([
      { month: '2024-12', total: 3500 },
      { month: '2025-02', total: 4500 },
      { month: '2025-03', total: 5001.5 },
    ]);
    expect(plan.accounts[4]).toMatchObject({ firstMonth: '2024-12', lastMonth: '2024-12', lastBalance: 500 });
    expect(plan.warnings).toEqual([
      'Cases vides : Compte Chèque (Sam), « Capital Mars 2025 » ; Compte Chèque (Sam), « Capital avril 2025 ». Pour ces mois, l’application reprend le dernier solde connu du compte.',
    ]);
    expect(plan.replacedMonths).toEqual([]);
  });

  it('applique les choix faits dans l’aperçu', () => {
    const shareplanId = plan.accounts[5]?.account.id ?? '';
    const vieId = plan.accounts[1]?.account.id ?? '';
    const changed = buildImportPlan(
      history,
      EMPTY,
      { convention: 'start', types: { [vieId]: 'pea' }, lockedUntil: { [shareplanId]: '' } },
      MAY_10,
    );
    expect(changed.accounts[1]?.account.type).toBe('pea');
    expect(changed.accounts[5]?.account.lockedUntil).toBeUndefined();
    // Le type change : le compte n'est plus marqué « actions de l'employeur » s'il n'est plus de l'épargne salariale.
    const other = buildImportPlan(history, EMPTY, { convention: 'start', types: { [shareplanId]: 'other' } }, MAY_10);
    expect(other.accounts[5]?.account.employerStock).toBeUndefined();
  });

  it('écarte les mois pas encore commencés', () => {
    const early = buildImportPlan(history, EMPTY, { convention: 'end' }, new Date(2025, 2, 10));
    expect(early.importedMonths).toEqual(['2025-01', '2025-03']);
    expect(early.warnings[0]).toBe('Colonne « Capital avril 2025 » ignorée : avril 2025 n’a pas encore commencé.');
    // Le Shareplan n'a de solde qu'en avril : il n'est pas créé.
    expect(early.accounts.map((item) => item.account.name)).not.toContain('Shareplan');
    expect(early.warnings).toContain('« Shareplan » (ligne 6) ignoré : aucun solde dans les mois repris.');
  });

  it('ne change rien quand on réimporte le même fichier', () => {
    const again = buildImportPlan(history, applyPlan(EMPTY, plan), { convention: 'start' }, MAY_10);
    expect(again.settings).toBeNull();
    expect(again.accounts.every((item) => !item.isNew)).toBe(true);
    expect(again.months).toEqual([]);
    expect(again.totals).toEqual(plan.totals);
  });
});

describe('buildImportPlan, foyer existant', () => {
  const settings = {
    people: [
      { id: 'a', name: 'alex' },
      { id: 'b', name: 'Sam' },
    ],
    profile: { risk: 'dynamic' as const, emergencyMonths: 6, notes: 'Projet' },
  };
  const months: MonthRecord[] = [
    { month: '2025-03', balances: { manual: 999, other: 50 }, contributions: {}, savedAt: 'hier', source: 'checkin' },
  ];
  const data = {
    settings,
    accounts: [
      { id: 'manual', name: 'Livret A', type: 'savings' as const, ownerId: 'a' },
      { id: 'other', name: 'Livret Jeune', type: 'savings' as const, ownerId: 'b' },
    ],
    months,
  };

  it('retrouve les personnes et les comptes déjà créés, et fusionne les bilans', () => {
    const plan = buildImportPlan(history, data, { convention: 'start' }, MAY_10);
    expect(plan.settings).toBeNull();
    expect(plan.people.map((mapping) => [mapping.fileName, mapping.personId, mapping.isNew])).toEqual([
      ['Alex', 'a', false],
      ['Sam', 'b', false],
    ]);
    expect(plan.accounts[0]).toMatchObject({ isNew: false, account: { id: 'manual' } });
    const march = plan.months.find((record) => record.month === '2025-03');
    expect(march).toMatchObject({ source: 'checkin', savedAt: 'hier', contributions: {} });
    expect(march?.balances).toMatchObject({ manual: 1150, other: 50 });
    expect(plan.replacedMonths).toEqual(['2025-03']);
  });

  it('suit le choix de personne fait dans l’aperçu', () => {
    const plan = buildImportPlan(history, data, { convention: 'start', people: { alex: 'b', sam: NEW_PERSON } }, MAY_10);
    expect(plan.settings?.people.map((person) => person.name)).toEqual(['alex', 'Sam', 'Sam']);
    expect(plan.settings?.profile.risk).toBe('dynamic');
    const newSam = plan.settings?.people[2];
    expect(plan.accounts.find((item) => item.account.name === 'Livret A')?.account.ownerId).toBe('b');
    expect(plan.accounts.find((item) => item.account.name === 'Shareplan')?.account.ownerId).toBe(newSam?.id);
    // La caution se partage entre les trois personnes.
    expect(plan.accounts.filter((item) => item.account.name === 'Caution (1/3)')).toHaveLength(3);
  });

  it('refuse un fichier sans titulaires quand le foyer n’existe pas encore', () => {
    const anonymous = parseHistory([{ name: 'F', rows: [['Compte', 'mars 2025', 'avril 2025'], ['Livret', 1, 2]] }]);
    expect(() => buildImportPlan(anonymous, EMPTY, { convention: 'end' }, MAY_10)).toThrow(NO_PEOPLE);
    const plan = buildImportPlan(anonymous, data, { convention: 'end' }, MAY_10);
    expect(plan.accounts.map((item) => item.account.name)).toEqual(['Livret (moitié)', 'Livret (moitié)']);
  });
});
