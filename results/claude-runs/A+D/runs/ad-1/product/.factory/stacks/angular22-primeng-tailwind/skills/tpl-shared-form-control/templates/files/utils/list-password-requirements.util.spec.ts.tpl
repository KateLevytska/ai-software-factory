import { describe, it, expect } from 'vitest';
import { PasswordRequirement } from '@shared/models/password-requirement.enum';
import { listPasswordRequirements } from './list-password-requirements.util';

const findMet = (password: string): PasswordRequirement[] =>
  listPasswordRequirements(password)
    .filter(state => state.met)
    .map(state => state.requirement);

describe('listPasswordRequirements', () => {
  it('lists every requirement, none met for an empty password', () => {
    expect(listPasswordRequirements('')).toHaveLength(Object.values(PasswordRequirement).length);
    expect(findMet('')).toEqual([]);
  });

  it('marks what a weak password already has', () => {
    expect(findMet('hotel2026')).toEqual([
      PasswordRequirement.Lowercase,
      PasswordRequirement.Digit,
      PasswordRequirement.Length,
    ]);
  });

  it('marks all of them for a strong password', () => {
    expect(findMet('Hotel#2026')).toEqual(Object.values(PasswordRequirement));
  });
});
