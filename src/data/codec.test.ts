import { describe, expect, it } from 'vitest';
import type { AppData } from '../domain/types';
import {
  decodeAccount,
  decodeAppData,
  decodeBudgetLine,
  decodeGoal,
  decodeMonth,
  decodeAnalysis,
  decodeSettings,
  decodeWardrobe,
  decodeNote,
  emptyRaw,
  encodeAppData,
  isDateKey,
  isDocId,
  SETTINGS_ID,
} from './codec';

const sample: AppData = {
  settings: {
    people: [
      {
        id: 'p1',
        name: 'Alex',
        birthYear: 2000,
        avatar: { base: 'm', skin: 2, hair: 0, hairStyle: 'curly', outfit: 4, accessory: 'glasses' },
      },
      { id: 'p2', name: 'Sam', userId: 'u_123abc' },
    ],
    profile: {
      risk: 'aggressive',
      emergencyMonths: 5,
      notes: 'Projet : acheter dans 3 ans',
      horizonYears: 20,
      drawdown: 'buy',
      crypto: 'small',
    },
    gameStart: '2026-11',
    yearCaps: { '2027': { p1: 9600, p2: 4800 } },
  },
  accounts: [
    { id: 'a1', name: 'Livret A', type: 'savings', ownerId: 'p1', institution: 'Banque' },
    {
      id: 'a2',
      name: 'Plan d’actions',
      type: 'employee_savings',
      ownerId: 'p2',
      lockedUntil: '2030-07-01',
      monthlyContribution: 100,
      employerStock: true,
      closedFrom: '2031-01',
      liquidity: 'mobilizable',
    },
  ],
  months: [
    { month: '2026-02', balances: { a1: 1000, a2: 50 }, savedAt: '2026-03-01T10:00:00Z', source: 'import' },
    {
      month: '2026-03',
      balances: { a1: 1100 },
      contributions: { a2: 100 },
      savedAt: '2026-04-02T09:00:00Z',
      source: 'checkin',
      done: { p1: '2026-04-02T09:00:00Z' },
    },
  ],
  budget: [
    { id: 'b1', kind: 'expense', label: 'Loyer', amount: 1200, owner: 'shared', split: 'income', firstShare: 0.5 },
    { id: 'b2', kind: 'income', label: 'Salaire', amount: 2500, owner: 'p1', split: 'equal', firstShare: 0.5 },
  ],
  goals: [
    {
      id: 'g1',
      name: 'Apport',
      target: 30000,
      targetMonth: '2029-12',
      accountIds: ['a1'],
      startAmount: 0,
      monthly: 400,
      annualRate: 0.02,
    },
  ],
  wardrobes: [{ personId: 'p1', owned: ['frame-pixel', 'hat-cap'], worn: { frame: 'frame-pixel', title: 'title-squirrel' } }],
  notes: [{ month: '2026-10', text: 'Achat de la voiture', authorId: 'p1', savedAt: '2026-11-02T09:00:00.000Z' }],
  analyses: [
    {
      month: '2026-03',
      createdAt: '2026-04-02T09:30:00Z',
      result: { summary: 'Bon mois.', points: [], verdicts: [{ accountId: 'a1', verdict: 'keep', reason: 'Sûr.' }], actions: [] },
    },
    {
      month: '2026-04',
      createdAt: '2026-05-02T09:30:00Z',
      result: {
        conviction: 'Votre priorité : investir chaque mois.',
        summary: 'Mois solide.',
        points: [],
        verdicts: [],
        actions: [
          { title: 'Ouvrir un PEA', detail: 'Pour prendre date.', certainty: 'high', caveat: 'Sauf achat proche.' },
          { title: 'Alléger les actions', detail: '' },
        ],
      },
      responses: ['done', null],
    },
  ],
};

describe('identifiants et dates', () => {
  it('accepte les identifiants permis par la base', () => {
    expect(isDocId('a1')).toBe(true);
    expect(isDocId('2b1f-4c_x.y~z:w@v+u')).toBe(true);
    expect(isDocId('a/b')).toBe(false);
    expect(isDocId('')).toBe(false);
    expect(isDocId('..')).toBe(false);
    expect(isDocId(42)).toBe(false);
  });

  it('reconnaît une date AAAA-MM-JJ', () => {
    expect(isDateKey('2030-07-01')).toBe(true);
    expect(isDateKey('2030-13-01')).toBe(false);
    expect(isDateKey('01/07/2030')).toBe(false);
  });
});

describe('aller-retour', () => {
  it('relit exactement ce qui a été écrit', () => {
    const { data, ignored } = decodeAppData(encodeAppData(sample));
    expect(ignored).toBe(0);
    expect(data).toEqual(sample);
  });

  it('n’écrit jamais de champ absent (la base n’accepte que du JSON)', () => {
    const raw = encodeAppData(sample);
    const body = raw.accounts.get('a1') as Record<string, unknown>;
    expect(Object.values(body)).not.toContain(undefined);
    expect(body).toEqual({ name: 'Livret A', type: 'savings', ownerId: 'p1', institution: 'Banque' });
  });
});

describe('documents abîmés', () => {
  it('ignore une liste de parties validées abîmée, sans perdre le bilan', () => {
    const record = decodeMonth('2026-03', { balances: { a1: 1 }, source: 'checkin', savedAt: '', done: { p1: 'pas une date' } });
    expect(record).not.toBeNull();
    expect(record?.done).toBeUndefined();
    expect(decodeMonth('2026-03', { balances: { a1: 1 }, done: { 'p/1': '2026-04-02T09:00:00Z' } })?.done).toBeUndefined();
  });

  it('écarte un compte sans nom, de type inconnu ou sans titulaire valide', () => {
    expect(decodeAccount('a1', { name: '', type: 'savings', ownerId: 'p1' })).toBeNull();
    expect(decodeAccount('a1', { name: 'X', type: 'lingots', ownerId: 'p1' })).toBeNull();
    expect(decodeAccount('a1', { name: 'X', type: 'savings', ownerId: 'p/1' })).toBeNull();
    expect(decodeAccount('a1', 'texte')).toBeNull();
  });

  it('ignore un champ facultatif abîmé sans perdre le compte', () => {
    const account = decodeAccount('a1', {
      name: 'X',
      type: 'pea',
      ownerId: 'p1',
      lockedUntil: 'bientôt',
      monthlyContribution: 'cent',
      employerStock: 'oui',
      liquidity: 'tout de suite',
    });
    expect(account).toEqual({ id: 'a1', name: 'X', type: 'pea', ownerId: 'p1' });
  });

  it('refuse un bilan dont un solde n’est pas un nombre', () => {
    expect(decodeMonth('2026-03', { balances: { a1: '1000' } })).toBeNull();
    expect(decodeMonth('2026-03', { balances: { a1: Number.NaN } })).toBeNull();
    expect(decodeMonth('mars', { balances: { a1: 1 } })).toBeNull();
  });

  it('refuse des réglages sans personne, ou avec deux fois la même', () => {
    expect(decodeSettings({ people: [] })).toBeNull();
    expect(
      decodeSettings({
        people: [
          { id: 'p1', name: 'A' },
          { id: 'p1', name: 'B' },
        ],
      }),
    ).toBeNull();
  });

  it('lit une explication de baisse et écarte celles qui sont abîmées', () => {
    expect(decodeNote('2026-10', { text: '  Achat de la voiture ', authorId: 'p1', savedAt: 'x' })).toEqual({
      month: '2026-10',
      text: 'Achat de la voiture',
      authorId: 'p1',
      savedAt: 'x',
    });
    expect(decodeNote('2026-10', { text: 'a'.repeat(600), authorId: 'p1' })?.text).toHaveLength(500);
    expect(decodeNote('octobre', { text: 'Texte', authorId: 'p1' })).toBeNull();
    expect(decodeNote('2026-10', { text: '   ', authorId: 'p1' })).toBeNull();
    expect(decodeNote('2026-10', { text: 'Texte', authorId: '../x' })).toBeNull();
    expect(decodeNote('2026-10', { text: 42, authorId: 'p1' })).toBeNull();
  });

  it('lit une garde-robe en ignorant les objets inconnus ou mal rangés', () => {
    expect(
      decodeWardrobe('p1', {
        owned: ['hat-cap', 'hat-cap', 'objet-inconnu', 42],
        worn: { hat: 'hat-cap', frame: 'hat-cap', pet: 'pet-licorne' },
      }),
    ).toEqual({ personId: 'p1', owned: ['hat-cap'], worn: { hat: 'hat-cap' } });
    expect(decodeWardrobe('p1', { owned: 'tout' })).toEqual({ personId: 'p1', owned: [], worn: {} });
    expect(decodeWardrobe('../x', {})).toBeNull();
  });

  it('ignore un départ du jeu et des caps abîmés, sans perdre les réglages', () => {
    const settings = decodeSettings({
      people: [{ id: 'p1', name: 'A' }],
      gameStart: '2026-13',
      yearCaps: { '2027': { p1: 'beaucoup', p9: 1000 }, deux: { p1: 10 }, '2028': { p1: 2400 } },
    });
    expect(settings?.gameStart).toBeUndefined();
    expect(settings?.yearCaps).toEqual({ '2028': { p1: 2400 } });
    expect(decodeSettings({ people: [{ id: 'p1', name: 'A' }], yearCaps: { '2027': { p1: -5 } } })?.yearCaps).toBeUndefined();
  });

  it('reprend le profil par défaut pour un champ abîmé', () => {
    const settings = decodeSettings({ people: [{ id: 'p1', name: 'A' }], profile: { risk: 'fou', emergencyMonths: 99 } });
    expect(settings?.profile).toEqual({ risk: 'balanced', emergencyMonths: 4, notes: '' });
    const odd = decodeSettings({
      people: [{ id: 'p1', name: 'A' }],
      profile: { risk: 'aggressive', emergencyMonths: 3, notes: '', horizonYears: 7, drawdown: 'paniquer', crypto: 'none' },
    });
    expect(odd?.profile).toEqual({ risk: 'aggressive', emergencyMonths: 3, notes: '', crypto: 'none' });
  });

  it('lit les réponses aux priorités de Claude sans dépasser le nombre de priorités', () => {
    const result = { summary: 'Ok', actions: [{ title: 'A' }, { title: 'B' }] };
    expect(decodeAnalysis('2026-04', { createdAt: '', result, responses: ['later', 'oui', 'done'] })?.responses).toEqual([
      'later',
      null,
    ]);
    expect(decodeAnalysis('2026-04', { createdAt: '', result, responses: [null, 'n’importe'] })).not.toHaveProperty(
      'responses',
    );
  });

  it('refuse une ligne de budget négative et un objectif sans montant', () => {
    expect(decodeBudgetLine('b1', { kind: 'expense', label: 'X', amount: -5, owner: 'p1' })).toBeNull();
    expect(decodeGoal('g1', { name: 'X', target: 0, targetMonth: '2030-01' })).toBeNull();
  });

  it('compte les documents ignorés au lieu de casser l’écran', () => {
    const raw = encodeAppData(sample);
    const broken = {
      ...raw,
      accounts: new Map([...raw.accounts, ['a3', { name: 42 }]]),
      settings: new Map([...raw.settings, ['autre', { people: [] }]]),
    };
    const { data, ignored } = decodeAppData(broken);
    expect(ignored).toBe(2);
    expect(data.accounts).toHaveLength(2);
    expect(data.settings?.people).toHaveLength(2);
  });

  it('trie les mois et accepte une base vide', () => {
    const raw = encodeAppData({ ...sample, months: [...sample.months].reverse() });
    expect(decodeAppData(raw).data.months.map((record) => record.month)).toEqual(['2026-02', '2026-03']);
    expect(decodeAppData(emptyRaw()).data).toEqual({
      settings: null,
      accounts: [],
      months: [],
      budget: [],
      goals: [],
      analyses: [],
      wardrobes: [],
      notes: [],
    });
    expect(SETTINGS_ID).toBe('household');
  });
});
