import { describe, it, expect } from 'vitest';
import { buildInitials } from './build-initials.util';

describe('buildInitials', () => {
  it('takes the first letter of each name, upper case', () => {
    expect(buildInitials('катерина', ' Коваль')).toBe('КК');
  });

  it('copes with a missing name', () => {
    expect(buildInitials('Olena', '')).toBe('O');
  });
});
