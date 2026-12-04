import { describe, it, expect } from 'vitest';
import { readQueryText } from './read-query-text.util';

describe('readQueryText', () => {
  it('F-29 AC-2: trims a text and reads nothing from a missing, blank or repeated value', () => {
    expect(readQueryText({ guest: ' Ол ' }, 'guest')).toBe('Ол');
    expect(readQueryText({ guest: '  ' }, 'guest')).toBeNull();
    expect(readQueryText({}, 'guest')).toBeNull();
    expect(readQueryText({ guest: ['a', 'b'] }, 'guest')).toBeNull();
  });
});
