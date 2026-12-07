import { describe, expect, it } from 'vitest';
import { joinNames, ofName } from './text';

describe('joinNames', () => {
  it('relie les prénoms par des virgules, puis « et »', () => {
    expect(joinNames([])).toBe('');
    expect(joinNames(['Alex'])).toBe('Alex');
    expect(joinNames(['Alex', 'Sam'])).toBe('Alex et Sam');
    expect(joinNames(['Alex', 'Sam', 'Charlie'])).toBe('Alex, Sam et Charlie');
  });
});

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
