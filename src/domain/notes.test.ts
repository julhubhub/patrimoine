import { describe, expect, it } from 'vitest';
import { gameState, XP_RULES } from './game';
import { monthDrop, NOTE_MAX_LENGTH, readNoteText } from './notes';
import { questBoard } from './questBoard';
import type { AppData } from './types';

// Foyer fictif : Alex (livret + PEA) et Sam (livret). Total : 2 500 € en janvier, 3 000 € en février,
// puis 2 600 € en mars (Alex a retiré 300 € de son livret et le PEA a perdu 100 €).
function household(overrides: Partial<AppData> = {}): AppData {
  return {
    settings: {
      people: [
        { id: 'p1', name: 'Alex', birthYear: 2000 },
        { id: 'p2', name: 'Sam', birthYear: 2001 },
      ],
      profile: { risk: 'dynamic', emergencyMonths: 4, notes: '' },
    },
    accounts: [
      { id: 'l1', name: 'Livret A', type: 'savings', ownerId: 'p1' },
      { id: 'pea', name: 'PEA', type: 'pea', ownerId: 'p1' },
      { id: 'l2', name: 'Livret A', type: 'savings', ownerId: 'p2' },
    ],
    months: [
      { month: '2026-01', balances: { l1: 1000, pea: 1000, l2: 500 }, savedAt: '2026-02-03T10:00:00Z', source: 'import' },
      { month: '2026-02', balances: { l1: 1300, pea: 1000, l2: 700 }, savedAt: '2026-03-03T10:00:00Z', source: 'checkin' },
      {
        month: '2026-03',
        balances: { l1: 1000, pea: 900, l2: 700 },
        contributions: { pea: 0 },
        savedAt: '2026-04-03T10:00:00Z',
        source: 'checkin',
        done: { p1: '2026-04-03T10:00:00Z', p2: '2026-04-03T10:00:00Z' },
      },
    ],
    budget: [],
    goals: [],
    analyses: [],
    ...overrides,
  };
}

const NOTE = { month: '2026-03', text: 'Achat du vélo', authorId: 'p2', savedAt: '2026-04-04T10:00:00Z' };

describe('baisse du mois', () => {
  it('compare le patrimoine du foyer au bilan précédent', () => {
    expect(monthDrop(household(), '2026-03')).toEqual({ month: '2026-03', since: '2026-02', change: -400 });
  });

  it('ne signale rien sans baisse, sans bilan précédent ou sans bilan ce mois-là', () => {
    expect(monthDrop(household(), '2026-02')).toBeNull();
    expect(monthDrop(household(), '2026-01')).toBeNull();
    expect(monthDrop(household(), '2026-04')).toBeNull();
  });

  it('compte depuis le dernier bilan, même avec un mois manquant entre les deux', () => {
    const data = household();
    data.months = data.months.filter((record) => record.month !== '2026-02');
    // Janvier 2 500 € → mars 2 600 € : pas de baisse.
    expect(monthDrop(data, '2026-03')).toBeNull();
  });
});

describe('texte de l’explication', () => {
  it('retire les espaces aux bords et refuse un texte vide ou trop long', () => {
    expect(readNoteText('  Achat du vélo ')).toEqual({ text: 'Achat du vélo' });
    expect(readNoteText('   ')).toHaveProperty('error');
    expect(readNoteText('a'.repeat(NOTE_MAX_LENGTH))).toEqual({ text: 'a'.repeat(NOTE_MAX_LENGTH) });
    expect(readNoteText('a'.repeat(NOTE_MAX_LENGTH + 1))).toHaveProperty('error');
  });
});

describe('XP de l’explication', () => {
  const noteGains = (data: AppData) =>
    gameState(data).months.flatMap((item) =>
      item.gains.filter((gain) => gain.reason === 'note').map((gain) => [item.month, gain.personId, gain.xp]),
    );

  it('rapporte son XP à la personne qui l’a écrite, le mois de la baisse', () => {
    expect(noteGains(household({ notes: [NOTE] }))).toEqual([['2026-03', 'p2', XP_RULES.note]]);
  });

  it('ne rapporte rien pour un mois sans baisse ou un auteur inconnu', () => {
    expect(noteGains(household({ notes: [{ ...NOTE, month: '2026-02' }] }))).toEqual([]);
    expect(noteGains(household({ notes: [{ ...NOTE, authorId: 'inconnu' }] }))).toEqual([]);
  });
});

describe('quête « Expliquer la baisse du mois »', () => {
  // Le 15 avril, le bilan en jeu est celui de mars.
  const TODAY = new Date(2026, 3, 15);
  const quest = (data: AppData) => questBoard(data, gameState(data), TODAY).monthQuests.find((item) => item.id === 'note');

  it('apparaît le mois d’une baisse, à faire par chacun', () => {
    expect(quest(household())).toMatchObject({ status: 'open', personIds: ['p1', 'p2'], xp: XP_RULES.note });
  });

  it('est réussie par la personne qui a écrit l’explication', () => {
    expect(quest(household({ notes: [NOTE] }))).toMatchObject({ status: 'done', personIds: ['p2'] });
  });

  it('n’apparaît pas quand le patrimoine n’a pas baissé', () => {
    const data = household();
    data.months = data.months.slice(0, 2);
    expect(questBoard(data, gameState(data), new Date(2026, 2, 15)).monthQuests.some((item) => item.id === 'note')).toBe(false);
  });
});
