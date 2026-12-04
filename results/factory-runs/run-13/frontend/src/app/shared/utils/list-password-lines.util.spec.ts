import { describe, it, expect } from 'vitest';
import { PasswordRequirement } from '../models/password-requirement.enum';
import { listPasswordLines } from './list-password-lines.util';

describe('listPasswordLines', () => {
  it('F-05 AC-3: lists the five requirements in the design order, each met or not', () => {
    const lines = listPasswordLines('Abcdefgh');
    expect(lines.map(line => line.requirement)).toEqual([
      PasswordRequirement.Uppercase,
      PasswordRequirement.Lowercase,
      PasswordRequirement.Digit,
      PasswordRequirement.SpecialCharacter,
      PasswordRequirement.Length,
    ]);
    expect(lines.map(line => line.met)).toEqual([true, true, false, false, true]);
  });

  it('F-05 AC-3: the length line names the limits of the product', () => {
    expect(listPasswordLines('').at(-1)?.text).toMatch(/^\d+–\d+ символів$/);
  });
});
