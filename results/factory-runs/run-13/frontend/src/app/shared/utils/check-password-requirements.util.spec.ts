import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { PasswordRequirement } from '@shared/models/password-requirement.enum';
import { checkPasswordRequirements } from './check-password-requirements.util';

describe('checkPasswordRequirements', () => {
  it('F-02 AC-5: tells which requirement a password lacks @BKG-AUTH-003', () => {
    expect(checkPasswordRequirements('password1')).toEqual({
      [PasswordRequirement.Length]: true,
      [PasswordRequirement.Lowercase]: true,
      [PasswordRequirement.Uppercase]: false,
      [PasswordRequirement.Digit]: true,
      [PasswordRequirement.SpecialCharacter]: false,
    });
  });

  it('F-02 AC-5: meets every requirement with Hotel#2026 @BKG-AUTH-003', () => {
    expect(Object.values(checkPasswordRequirements('Hotel#2026')).every(Boolean)).toBe(true);
  });

  it('F-02 AC-5: counts a Cyrillic letter as none of the Latin ones @BKG-AUTH-003', () => {
    const met = checkPasswordRequirements('ПарольАБВ1#');
    expect(met[PasswordRequirement.Lowercase]).toBe(false);
    expect(met[PasswordRequirement.Uppercase]).toBe(false);
  });
});

describe('checkPasswordRequirements length', () => {
  const { minLength, maxLength } = PRODUCT_CONFIG.accounts.password;
  const hasValidLength = (password: string) =>
    checkPasswordRequirements(password)[PasswordRequirement.Length];

  it('F-02 AC-5: counts characters, not UTF-16 units, as the server does @BKG-AUTH-003', () => {
    const atMaximum = `Aa1#${'😀'.repeat(maxLength - 4)}`;
    expect(atMaximum.length).toBeGreaterThan(maxLength);
    expect(hasValidLength(atMaximum)).toBe(true);
    expect(hasValidLength(`${atMaximum}😀`)).toBe(false);
    expect(hasValidLength(`Aa1#${'😀'.repeat(minLength - 4)}`)).toBe(true);
    expect(hasValidLength(`Aa1#${'😀'.repeat(minLength - 5)}`)).toBe(false);
  });

  it('F-02 AC-5: refuses a password with a line break, which the server’s one-line expression refuses @BKG-AUTH-003', () => {
    expect(hasValidLength('Hotel#\n2026')).toBe(false);
    expect(hasValidLength('Hotel#\r2026')).toBe(false);
  });
});
