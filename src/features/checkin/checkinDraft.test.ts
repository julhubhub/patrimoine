import { describe, expect, it } from 'vitest';
import type { CheckinLine } from '../../domain/checkin';
import { CONTRIBUTION_WITHOUT_BALANCE, INVALID_AMOUNT, looksForgotten, readCheckin, textsFor } from './checkinDraft';

const livret: CheckinLine = {
  account: { id: 'la', name: 'Livret A', type: 'savings', ownerId: 'a' },
  previous: { month: '2026-10', amount: 5100 },
  balance: 5100,
  invested: false,
  contribution: null,
};

const pea: CheckinLine = {
  account: { id: 'pea', name: 'PEA', type: 'pea', ownerId: 'a', monthlyContribution: 150 },
  previous: { month: '2026-10', amount: 2250.5 },
  balance: 2250.5,
  invested: true,
  contribution: 150,
};

describe('textsFor', () => {
  it('affiche les valeurs proposées, à la française', () => {
    expect(textsFor(pea, {})).toEqual({ balance: '2250,5', contribution: '150' });
  });

  it('garde ce que la personne a écrit, même vide', () => {
    expect(textsFor(pea, { pea: { contribution: '' } })).toEqual({ balance: '2250,5', contribution: '' });
  });

  it('propose le versement prévu seulement une fois le solde écrit', () => {
    const fresh: CheckinLine = { ...pea, balance: null };
    expect(textsFor(fresh, {})).toEqual({ balance: '', contribution: '' });
    expect(textsFor(fresh, { pea: { balance: '2400' } })).toEqual({ balance: '2400', contribution: '150' });
  });
});

describe('readCheckin', () => {
  it('lit les montants proposés et saisis', () => {
    const result = readCheckin([livret, pea], { la: { balance: '5 300' }, pea: { balance: '2400,25' } });
    expect(result.errors).toEqual({});
    expect(result.entries).toEqual([
      { accountId: 'la', balance: 5300, contribution: null },
      { accountId: 'pea', balance: 2400.25, contribution: 150 },
    ]);
  });

  it('une case vide n’est pas une erreur', () => {
    const result = readCheckin([livret], { la: { balance: '  ' } });
    expect(result.errors).toEqual({});
    expect(result.entries).toEqual([{ accountId: 'la', balance: null, contribution: null }]);
  });

  it('signale un montant illisible, et le compte comme vide dans l’aperçu', () => {
    const result = readCheckin([livret, pea], { la: { balance: 'cent' }, pea: { contribution: '1O0' } });
    expect(result.errors).toEqual({ la: { balance: INVALID_AMOUNT }, pea: { contribution: INVALID_AMOUNT } });
    expect(result.entries[0]).toEqual({ accountId: 'la', balance: null, contribution: null });
    expect(result.entries[1]).toEqual({ accountId: 'pea', balance: 2250.5, contribution: null });
  });

  it('refuse un versement écrit sans solde', () => {
    const result = readCheckin([pea], { pea: { balance: '', contribution: '150' } });
    expect(result.errors).toEqual({ pea: { contribution: CONTRIBUTION_WITHOUT_BALANCE } });
  });

  it('solde vidé : le versement proposé disparaît aussi, sans erreur', () => {
    const result = readCheckin([pea], { pea: { balance: '' } });
    expect(result.errors).toEqual({});
    expect(result.entries).toEqual([{ accountId: 'pea', balance: null, contribution: null }]);
  });

  it('accepte un retrait (versement négatif)', () => {
    const result = readCheckin([pea], { pea: { contribution: '-500' } });
    expect(result.entries).toEqual([{ accountId: 'pea', balance: 2250.5, contribution: -500 }]);
  });
});

describe('looksForgotten', () => {
  it('repère un placement au solde inchangé malgré un versement', () => {
    expect(looksForgotten(pea, { balance: '2250,5', contribution: '150' })).toBe(true);
  });

  it('ne dit rien si le solde a bougé, sans versement, ou hors placement', () => {
    expect(looksForgotten(pea, { balance: '2400', contribution: '150' })).toBe(false);
    expect(looksForgotten(pea, { balance: '2250,5', contribution: '0' })).toBe(false);
    expect(looksForgotten(pea, { balance: '2250,5', contribution: '' })).toBe(false);
    expect(looksForgotten(livret, { balance: '5100', contribution: '150' })).toBe(false);
  });
});
