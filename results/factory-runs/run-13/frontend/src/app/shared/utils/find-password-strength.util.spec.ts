import { describe, it, expect } from 'vitest';
import { PasswordStrengthLevel } from '../models/password-strength-level.enum';
import { findPasswordStrength } from './find-password-strength.util';

describe('findPasswordStrength', () => {
  it('F-05 AC-3: weak up to 2 points, medium from 3 to 6, strong from 7', () => {
    expect(findPasswordStrength(0)).toBe(PasswordStrengthLevel.Weak);
    expect(findPasswordStrength(2)).toBe(PasswordStrengthLevel.Weak);
    expect(findPasswordStrength(3)).toBe(PasswordStrengthLevel.Medium);
    expect(findPasswordStrength(6)).toBe(PasswordStrengthLevel.Medium);
    expect(findPasswordStrength(7)).toBe(PasswordStrengthLevel.Strong);
    expect(findPasswordStrength(8)).toBe(PasswordStrengthLevel.Strong);
  });
});
