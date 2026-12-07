import { describe, expect, it } from 'vitest';
import { inferAccountType, monthFromHeader, NO_HISTORY, NO_NAME_COLUMN, normalizeText, parseHistory } from './history';
import type { Sheet } from './xlsx';

// Données fictives, construites comme notre fichier : titres, colonnes de variation intercalées, fautes de frappe.
const capital: Sheet = {
  name: 'Capital',
  rows: [
    [
      'Personne',
      'Organisme',
      'Descriptif',
      'Versement p/mois',
      'Capital janvier 2025',
      'Croissance',
      'Capital Mars 2025',
      'Variation Mars à Avrill 2025',
      'Capital Avrill 2025',
    ],
    ['Alex', 'Banque Nord', 'Livret A', 0, 1000, 0.1, 1100, 50, 1150],
    ['Alex', 'Assureur Sud', 'Epargne Vie', 100, 2000, null, 2100.004, null, '2 250,50 €'],
    [null, null, 'Caution', null, null, null, 800, null, 801],
    ['Sam', 'Banque Est', 'Compte Chèque ', 0, 500, null, 'n/a', null, '12,3,4'],
    ['Sam', 'Courtier Ouest', 'Shareplan', null, null, null, null, null, 300],
    [],
    [null, null, 'Total', null, 3500, null, 4000, null, 5000],
    ['Sam', null, null, null, 5],
    ['Sam', null, 'Vide', null, null, null, null, null, null],
  ],
};

const shareplan: Sheet = {
  name: 'Shareplan',
  rows: [
    ['Date', 'Achat'],
    ['Blocage', 'jusqu’au 01/07/2030'],
  ],
};

describe('normalizeText', () => {
  it('retire accents, apostrophes, majuscules et espaces en trop', () => {
    expect(normalizeText('  Caisse d’Épargne  ')).toBe('caisse d epargne');
    expect(normalizeText('Compte Chèque ')).toBe('compte cheque');
  });
});

describe('monthFromHeader', () => {
  it('reconnaît le mois, même abrégé, accentué ou avec une faute de frappe', () => {
    expect(monthFromHeader('Capital janvier 2025')).toBe('2025-01');
    expect(monthFromHeader('Capital Avrill 2025')).toBe('2025-04');
    expect(monthFromHeader('Capital août 2026')).toBe('2026-08');
    expect(monthFromHeader('Capital Aout 2025')).toBe('2025-08');
    expect(monthFromHeader('Capital Decembre 2025')).toBe('2025-12');
    expect(monthFromHeader('capital fevrier 2026')).toBe('2026-02');
    expect(monthFromHeader('sept. 2025')).toBe('2025-09');
    expect(monthFromHeader('Solde juil 2024')).toBe('2024-07');
  });

  it('refuse les autres titres et les mois ambigus', () => {
    expect(monthFromHeader('Variation Mars à Avril 2025')).toBeNull();
    expect(monthFromHeader('Croissance de Janvier à Mars')).toBeNull();
    expect(monthFromHeader('Capital mars')).toBeNull();
    expect(monthFromHeader('Capital jui 2025')).toBeNull();
    expect(monthFromHeader('Capital ma 2025')).toBeNull();
    expect(monthFromHeader('Capital maison 2025')).toBeNull();
    expect(monthFromHeader('Capital mars 1850')).toBeNull();
  });
});

describe('inferAccountType', () => {
  it.each([
    ['Livret A', 'Banque Nord', 'savings', false],
    ['Livret Jeune', null, 'savings', false],
    ['Compte Chèque', 'Caisse d’épargne', 'current', false],
    ['Cash', 'Courtier Ouest', 'current', false],
    ['Compte titre ordinaire', null, 'stock_account', false],
    ['Epargne Vie', 'Assureur Sud', 'life_insurance', false],
    ['Compte épargne', 'Carac', 'life_insurance', false],
    ['Crypto', null, 'crypto', false],
    ['PER', 'Assureur Sud', 'retirement', false],
    ['Shareplan', null, 'employee_savings', true],
    ['PEE', null, 'employee_savings', false],
    ['PEL', 'Caisse d’épargne', 'home_savings', false],
    ['PEA', null, 'pea', false],
    ['Caution', null, 'other', false],
  ] as const)('« %s » (%s) → %s', (name, institution, type, employerStock) => {
    expect(inferAccountType(name, institution)).toEqual({ type, employerStock });
  });
});

describe('parseHistory', () => {
  const history = parseHistory([{ name: 'Résumé', rows: [['Notes']] }, capital, shareplan]);

  it('trouve la feuille et les colonnes de soldes', () => {
    expect(history.sheetName).toBe('Capital');
    expect(history.columns).toEqual([
      { index: 4, label: 'Capital janvier 2025', labelMonth: '2025-01' },
      { index: 6, label: 'Capital Mars 2025', labelMonth: '2025-03' },
      { index: 8, label: 'Capital Avrill 2025', labelMonth: '2025-04' },
    ]);
  });

  it('lit chaque compte, ses soldes et son versement, et ignore la ligne de total', () => {
    expect(history.rows.map((row) => row.name)).toEqual([
      'Livret A',
      'Epargne Vie',
      'Caution',
      'Compte Chèque',
      'Shareplan',
    ]);
    const [livret, vie, caution, cheque, plan] = history.rows;
    expect(livret).toMatchObject({ ownerName: 'Alex', institution: 'Banque Nord', monthly: null, type: 'savings', line: 2 });
    expect([...(livret?.values ?? [])]).toEqual([
      [4, 1000],
      [6, 1100],
      [8, 1150],
    ]);
    expect(vie?.monthly).toBe(100);
    expect([...(vie?.values ?? [])]).toEqual([
      [4, 2000],
      [6, 2100],
      [8, 2250.5],
    ]);
    expect(caution).toMatchObject({ ownerName: null, institution: null, type: 'other' });
    expect([...(cheque?.values ?? [])]).toEqual([[4, 500]]);
    expect(plan).toMatchObject({ type: 'employee_savings', employerStock: true, lockedUntil: '2030-07-01' });
    expect(history.ownerNames).toEqual(['Alex', 'Sam']);
  });

  it('signale ce qui est ignoré', () => {
    expect(history.warnings).toEqual([
      '« Compte Chèque » (ligne 5) : montant illisible dans « Capital Avrill 2025 », case ignorée.',
      'Ligne 9 ignorée : des soldes, mais pas de nom de compte.',
      '« Vide » (ligne 10) ignoré : aucun solde.',
    ]);
  });

  it('donne une clé stable à chaque ligne, différente pour deux lignes identiques', () => {
    const twice = parseHistory([
      {
        name: 'Feuille',
        rows: [
          ['Compte', 'mars 2025', 'avril 2025'],
          ['Livret A', 1, 2],
          ['Livret A', 3, 4],
        ],
      },
    ]);
    expect(twice.rows.map((row) => row.key)).toEqual(['||livret a', '||livret a#2']);
    expect(twice.ownerNames).toEqual([]);
  });

  it('prend la première colonne libre à gauche des soldes si aucun titre ne désigne les comptes', () => {
    const history = parseHistory([{ name: 'F', rows: [['Qui', '', 'mars 2025', 'avril 2025'], ['Sam', 'Livret', 1, 2]] }]);
    expect(history.rows[0]).toMatchObject({ ownerName: 'Sam', name: 'Livret' });
  });

  it('refuse un classeur sans historique', () => {
    expect(() => parseHistory([{ name: 'F', rows: [['Compte', 'Solde'], ['Livret A', 10]] }])).toThrow(NO_HISTORY);
    expect(() => parseHistory([{ name: 'F', rows: [['mars 2025', 'avril 2025'], [1, 2]] }])).toThrow(NO_NAME_COLUMN);
  });
});
