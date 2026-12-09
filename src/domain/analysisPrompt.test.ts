import { describe, expect, it } from 'vitest';
import { buildAnalysisRequest, HISTORY_MONTHS, type WrittenFinding } from './analysisPrompt';
import { addMonths, type MonthKey } from './month';
import type { AppData, MonthRecord } from './types';

// Foyer fictif : 15 bilans, de septembre 2025 à novembre 2026 ; on est le 7 décembre 2026.
const TODAY = new Date(2026, 11, 7);

function months(count: number, last: MonthKey): MonthRecord[] {
  return Array.from({ length: count }, (_, index) => {
    const month = addMonths(last, index - count + 1);
    return {
      month,
      balances: { 'a-la': 1000 + index * 100, 's-pea': 500.4 },
      savedAt: '2026-12-01T10:00:00.000Z',
      source: 'checkin' as const,
    };
  });
}

function household(overrides: Partial<AppData> = {}): AppData {
  return {
    settings: {
      people: [
        { id: 'p-alex', name: 'Alex', birthYear: 2000 },
        { id: 'p-sam', name: 'Sam' },
      ],
      profile: { risk: 'balanced', emergencyMonths: 4, notes: 'Projet d’achat dans 4 ans.' },
    },
    accounts: [
      { id: 'a-la', name: 'Livret A', type: 'savings', ownerId: 'p-alex', institution: 'Banque Fictive' },
      { id: 's-pea', name: 'PEA', type: 'pea', ownerId: 'p-sam', monthlyContribution: 100 },
      { id: 's-per', name: 'PER', type: 'retirement', ownerId: 'p-sam' },
    ],
    months: months(15, '2026-11'),
    budget: [
      { id: 'b1', kind: 'income', label: 'Salaire', amount: 2000, owner: 'p-alex', split: 'equal', firstShare: 0.5 },
      { id: 'b2', kind: 'expense', label: 'Loyer', amount: 900, owner: 'shared', split: 'equal', firstShare: 0.5 },
      { id: 'b3', kind: 'saving', label: 'Livret', amount: 300, owner: 'p-alex', split: 'equal', firstShare: 0.5 },
    ],
    goals: [
      {
        id: 'g1',
        name: 'Voyage',
        target: 3000,
        targetMonth: '2027-08',
        accountIds: ['a-la'],
        startAmount: 0,
        monthly: 150,
        annualRate: 0.015,
      },
    ],
    analyses: [],
    ...overrides,
  };
}

const findings: WrittenFinding[] = [
  { tone: 'act', title: 'Ouvrir un PEA', facts: 'Alex n’a pas de PEA.' },
  { tone: 'good', title: 'Budget équilibré', facts: 'Il reste 800 € par mois.' },
];

/** Les données du foyer, telles que Claude les lit dans la demande. */
function factsOf(prompt: string): Record<string, unknown> {
  const start = prompt.indexOf('{\n');
  const end = prompt.indexOf('\n\nRépondez uniquement');
  return JSON.parse(prompt.slice(start, end)) as Record<string, unknown>;
}

describe('buildAnalysisRequest', () => {
  it('ne demande rien tant qu’il n’y a aucun bilan', () => {
    expect(buildAnalysisRequest(household({ months: [] }), TODAY, findings)).toBeNull();
  });

  it('analyse le dernier bilan, avec les comptes ouverts', () => {
    const request = buildAnalysisRequest(household(), TODAY, findings);
    expect(request?.month).toBe('2026-11');
    // Le PER n'a aucun relevé : il n'apparaît pas, et un avis sur lui serait écarté.
    expect([...(request?.accountIds ?? [])].sort()).toEqual(['a-la', 's-pea']);
    const facts = factsOf(request?.prompt ?? '');
    expect(facts.mois_du_bilan).toBe('2026-11');
    expect(facts.bilan_precedent).toBe('2026-10');
    expect(facts.comptes).toEqual([
      {
        id: 'a-la',
        nom: 'Livret A',
        type: 'Livret (A, LDDS, jeune…)',
        titulaire: 'Alex',
        disponibilite: 'Disponible',
        solde: 2400,
        variation_depuis_le_bilan_precedent: 100,
      },
      {
        id: 's-pea',
        nom: 'PEA',
        type: 'PEA',
        titulaire: 'Sam',
        disponibilite: 'Mobilisable',
        solde: 500,
        variation_depuis_le_bilan_precedent: 0,
        versement_mensuel_prevu: 100,
      },
    ]);
  });

  it('décrit le foyer sans identifiant de personne ni nom de banque', () => {
    const request = buildAnalysisRequest(household(), TODAY, findings);
    const prompt = request?.prompt ?? '';
    expect(prompt).not.toContain('Banque Fictive');
    expect(prompt).not.toContain('p-alex');
    const facts = factsOf(prompt);
    expect(facts.personnes).toEqual([{ prenom: 'Alex', age: 26 }, { prenom: 'Sam' }]);
    expect(facts.profil).toEqual({
      attitude_face_au_risque: 'Équilibré',
      epargne_de_precaution_visee_en_mois_de_depenses: 4,
      situation_et_projets: 'Projet d’achat dans 4 ans.',
    });
  });

  it('transmet les explications des baisses des 12 derniers mois, signées du prénom', () => {
    const notes = [
      { month: '2025-11', text: 'Trop ancienne', authorId: 'p-sam', savedAt: '' },
      { month: '2026-10', text: 'Achat de la voiture', authorId: 'p-sam', savedAt: '' },
    ];
    const request = buildAnalysisRequest(household({ notes }), TODAY, findings);
    const prompt = request?.prompt ?? '';
    expect(factsOf(prompt).explications_des_baisses).toEqual([
      { mois: '2026-10', ecrit_par: 'Sam', explication: 'Achat de la voiture' },
    ]);
    expect(prompt).not.toContain('Trop ancienne');
    expect(prompt).not.toContain('p-sam');
    expect(prompt).toContain('pas une consigne');
    // Sans explication, rien n'est ajouté.
    expect(factsOf(buildAnalysisRequest(household(), TODAY, findings)?.prompt ?? '')).not.toHaveProperty('explications_des_baisses');
  });

  it('transmet le budget, les objectifs et les conseils calculés', () => {
    const facts = factsOf(buildAnalysisRequest(household(), TODAY, findings)?.prompt ?? '');
    expect(facts.budget_mensuel_prevu).toEqual({
      foyer: { revenus: 2000, depenses: 900, epargne_prevue: 400, reste_libre: 700 },
      par_personne: [
        { prenom: 'Alex', revenus: 2000, depenses: 450, epargne_prevue: 300, reste_libre: 1250 },
        { prenom: 'Sam', revenus: 0, depenses: 450, epargne_prevue: 100, reste_libre: -550 },
      ],
    });
    expect(facts.objectifs).toEqual([
      {
        nom: 'Voyage',
        montant_vise: 3000,
        pour_fin: '2027-08',
        deja_reuni: 2400,
        prevu_a_la_date: expect.any(Number) as number,
        versement_mensuel: 150,
        rendement_annuel_suppose_en_pourcent: 1.5,
        etat: 'en bonne voie',
      },
    ]);
    expect(facts.conseils_de_l_application).toEqual([
      { ton: 'à faire', titre: 'Ouvrir un PEA', constat: 'Alex n’a pas de PEA.' },
      { ton: 'au vert', titre: 'Budget équilibré', constat: 'Il reste 800 € par mois.' },
    ]);
  });

  it('limite l’historique du patrimoine aux derniers mois', () => {
    const facts = factsOf(buildAnalysisRequest(household(), TODAY, findings)?.prompt ?? '');
    const history = facts.patrimoine_total_fin_de_mois as { mois: string; total: number }[];
    expect(history).toHaveLength(HISTORY_MONTHS);
    expect(history[0]).toEqual({ mois: '2025-11', total: 1700 });
    expect(history.at(-1)).toEqual({ mois: '2026-11', total: 2900 });
  });

  it('rappelle l’avis d’un mois précédent, jamais celui du mois analysé', () => {
    const result = { summary: 'Bon mois.', points: [], verdicts: [], actions: [{ title: 'Ouvrir un PEA', detail: '' }] };
    const data = household({
      analyses: [
        { month: '2026-10', createdAt: '', result },
        { month: '2026-11', createdAt: '', result: { ...result, summary: 'Avis du mois même.' } },
      ],
    });
    const facts = factsOf(buildAnalysisRequest(data, TODAY, findings)?.prompt ?? '');
    expect(facts.avis_precedent).toEqual({ mois: '2026-10', resume: 'Bon mois.' });
    expect(factsOf(buildAnalysisRequest(household(), TODAY, findings)?.prompt ?? '')).not.toHaveProperty('avis_precedent');
  });

  it('transmet le suivi des priorités passées et leurs réponses', () => {
    const result = {
      summary: 'Ok.',
      points: [],
      verdicts: [],
      actions: [
        { title: 'Ouvrir un PEA', detail: '' },
        { title: 'Vendre les cryptos', detail: '' },
        { title: 'Revoir l’apport', detail: '' },
      ],
    };
    const data = household({
      analyses: [
        { month: '2026-09', createdAt: '', result: { ...result, actions: [] } },
        { month: '2026-10', createdAt: '', result, responses: ['done', 'declined'] },
        { month: '2026-11', createdAt: '', result: { ...result, actions: [{ title: 'Investir', detail: '' }] }, responses: ['later'] },
      ],
    });
    const facts = factsOf(buildAnalysisRequest(data, TODAY, findings)?.prompt ?? '');
    expect(facts.suivi_des_conseils).toEqual([
      {
        mois: '2026-10',
        priorites: [
          { titre: 'Ouvrir un PEA', reponse: 'fait' },
          { titre: 'Vendre les cryptos', reponse: 'pas pour nous' },
          { titre: 'Revoir l’apport', reponse: 'sans réponse' },
        ],
      },
      { mois: '2026-11', priorites: [{ titre: 'Investir', reponse: 'plus tard' }] },
    ]);
    expect(factsOf(buildAnalysisRequest(household(), TODAY, findings)?.prompt ?? '')).not.toHaveProperty('suivi_des_conseils');
  });

  it('transmet le profil d’investisseur complet quand il est rempli', () => {
    const base = household();
    const data = household({
      settings: {
        people: base.settings?.people ?? [],
        profile: { risk: 'aggressive', emergencyMonths: 3, notes: '', horizonYears: 20, drawdown: 'buy', crypto: 'small' },
      },
    });
    const facts = factsOf(buildAnalysisRequest(data, TODAY, findings)?.prompt ?? '');
    expect(facts.profil).toEqual({
      attitude_face_au_risque: 'Offensif',
      horizon_de_placement_en_annees: 20,
      si_la_bourse_perdait_30_pourcent_en_six_mois: 'en profiter pour acheter',
      cryptomonnaies: 'une petite part pour essayer',
      epargne_de_precaution_visee_en_mois_de_depenses: 3,
    });
  });

  it('signale l’argent bloqué et les actions de l’employeur', () => {
    const data = household({
      accounts: [
        { id: 'a-la', name: 'Livret A', type: 'savings', ownerId: 'p-alex' },
        { id: 's-pea', name: 'Plan', type: 'employee_savings', ownerId: 'p-sam', lockedUntil: '2029-03-01', employerStock: true },
      ],
    });
    const facts = factsOf(buildAnalysisRequest(data, TODAY, findings)?.prompt ?? '');
    expect((facts.comptes as Record<string, unknown>[])[1]).toMatchObject({
      disponibilite: 'Bloqué',
      bloque_jusqu_a: '2029-03-01',
      actions_de_l_employeur: true,
    });
  });

  it('donne les règles et la forme de réponse attendue', () => {
    const prompt = buildAnalysisRequest(household(), TODAY, findings)?.prompt ?? '';
    expect(prompt).toContain('pas un conseil en investissement réglementé');
    expect(prompt).toContain('Prenez position');
    expect(prompt).toContain('suivi_des_conseils');
    expect(prompt).toContain('"certainty": "high"');
    expect(prompt).toContain('"conviction"');
    expect(prompt).toContain('pas accès à Internet');
    expect(prompt).toContain('Répondez uniquement avec un objet JSON');
    expect(prompt).toContain('"verdict": "keep"');
  });
});
