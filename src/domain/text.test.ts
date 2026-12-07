import { describe, expect, it } from 'vitest';
import { ofName } from './text';

describe('ofName', () => {
  it('élide devant une voyelle, un accent ou un h', () => {
    expect(ofName('Emma')).toBe('d’Emma');
    expect(ofName('Émile')).toBe('d’Émile');
    expect(ofName('hugo')).toBe('d’hugo');
  });

  it('garde « de » devant une consonne', () => {
    expect(ofName('Louis')).toBe('de Louis');
    expect(ofName(' Sam ')).toBe('de Sam');
  });
});
