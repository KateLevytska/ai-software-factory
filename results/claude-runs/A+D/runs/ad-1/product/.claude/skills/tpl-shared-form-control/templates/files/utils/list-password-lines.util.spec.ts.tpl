import { describe, it, expect } from 'vitest';
import { PasswordRequirement } from '@shared/models/password-requirement.enum';
import { listPasswordLines } from './list-password-lines.util';

const NO_LINES = { showRequirements: false, showMatch: false, differs: false };

describe('listPasswordLines', () => {
  it('lists nothing when the field shows no lines', () => {
    expect(listPasswordLines('Hotel#2026', NO_LINES)).toEqual([]);
  });

  it('DEF-FLD-04: lists the requirements in their order', () => {
    const lines = listPasswordLines('hotel', { ...NO_LINES, showRequirements: true });
    expect(lines.map(line => line.requirement)).toEqual(Object.values(PasswordRequirement));
    expect(lines.find(line => line.requirement === PasswordRequirement.Lowercase)?.met).toBe(true);
  });

  it('DEF-ACC-04: the match line is met only for a filled confirm field that does not differ', () => {
    const match = { ...NO_LINES, showMatch: true };
    expect(listPasswordLines('Hotel#2026', match)).toEqual([{ requirement: null, met: true }]);
    expect(listPasswordLines('Hotel#2026', { ...match, differs: true })[0]?.met).toBe(false);
    expect(listPasswordLines('', match)[0]?.met).toBe(false);
  });
});
