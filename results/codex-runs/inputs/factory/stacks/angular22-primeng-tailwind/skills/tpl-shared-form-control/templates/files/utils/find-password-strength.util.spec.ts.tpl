import { describe, it, expect } from 'vitest';
import { PasswordStrength } from '@shared/models/password-strength.enum';
import { findPasswordStrength } from './find-password-strength.util';

describe('findPasswordStrength', () => {
  it('names the level at the boundaries', () => {
    expect(findPasswordStrength(2)).toBe(PasswordStrength.Weak);
    expect(findPasswordStrength(3)).toBe(PasswordStrength.Medium);
    expect(findPasswordStrength(6)).toBe(PasswordStrength.Medium);
    expect(findPasswordStrength(7)).toBe(PasswordStrength.Strong);
  });
});
