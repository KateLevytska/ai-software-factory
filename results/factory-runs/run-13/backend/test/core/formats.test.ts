// BKG-AUTH-002, BKG-AUTH-003, DEF-ACC-06, DEF-ACC-10: the formats of an account's fields, at their boundaries.
import { Value } from '@sinclair/typebox/value';
import { describe, expect, it } from 'vitest';
import {
  EmailField,
  findPasswordProblems,
  PasswordField,
  PersonNameField,
  PhoneField,
} from '../../src/core/formats.ts';
import { hashPassword, verifyPassword } from '../../src/core/passwords.ts';
import { PRODUCT_CONFIG } from '../../src/core/product.config.ts';

const { email, password } = PRODUCT_CONFIG.accounts;

describe('account formats', () => {
  it.each([
    ['guest@hotel.ua', true],
    ['guest@hotel', false],
    ['guest.hotel.ua', false],
    ['', false],
    [`${'a'.repeat(email.maxLength - '@hotel.ua'.length)}@hotel.ua`, true],
    [`${'a'.repeat(email.maxLength - '@hotel.ua'.length + 1)}@hotel.ua`, false],
  ])('B-02 AC-2: the e-mail %#, %s, is accepted: %s @BKG-AUTH-002', (value, accepted) => {
    expect(Value.Check(EmailField, value)).toBe(accepted);
  });

  it.each([
    ['Hotel#2026', true],
    ['password1', false],
    ['12345678', false],
    ['Hotel#20', true],
    ['Hotel#2', false],
    ['A'.repeat(password.maxLength - 3) + 'a1#', true],
    ['A'.repeat(password.maxLength - 2) + 'a1#', false],
    ['HOTEL#2026', false],
    ['hotel#2026', false],
    ['Hotel#abcd', false],
    ['Hotel2026ab', false],
    ['Hotel\\2026', true],
    ['Hotel]2026', true],
    ['Hotel^2026', true],
    ['Hotel-2026', true],
    ['Hotel#2026\n', false],
    ['Hotel#\n2026', false],
  ])('B-02 AC-9: the password %s is accepted: %s @BKG-AUTH-003', (value, accepted) => {
    expect(Value.Check(PasswordField, value)).toBe(accepted);
    expect(findPasswordProblems(value).length === 0).toBe(accepted);
  });

  it('B-02 AC-9: a password with a line break is refused by the same expression everywhere, in words @BKG-AUTH-003', () => {
    expect(findPasswordProblems('Hotel#2026\n')).toEqual([expect.stringContaining('line')]);
  });

  it('B-02 AC-9: names what a password lacks @BKG-AUTH-003', () => {
    expect(findPasswordProblems('password1')).toEqual([
      expect.stringContaining('uppercase'),
      expect.stringContaining('special character'),
    ]);
    expect(findPasswordProblems('Hi#1')).toEqual([
      `${password.minLength}–${password.maxLength} characters`,
    ]);
  });

  it.each([
    ['Олена', true],
    ["O'Neil", true],
    ['Anna-Maria', true],
    ['A', false],
    ['--', false],
    [' A', false],
    ['A ', false],
    ['-Anna', false],
    ['Anna-', false],
    ['Al', true],
    ['R2D2', false],
    ['A'.repeat(PRODUCT_CONFIG.accounts.personName.maxLength + 1), false],
  ])('B-02 AC-8: the name %s is accepted: %s', (value, accepted) => {
    expect(Value.Check(PersonNameField, value)).toBe(accepted);
  });

  it.each([
    ['+380501234567', true],
    ['0501234567', false],
    ['+38050123456', false],
  ])('B-02 AC-8: the phone %s is accepted: %s', (value, accepted) => {
    expect(Value.Check(PhoneField, value)).toBe(accepted);
  });
});

describe('password storage', () => {
  it('B-02 AC-1: keeps a salted hash that only the right password matches', async () => {
    const first = await hashPassword('Hotel#2026');
    const second = await hashPassword('Hotel#2026');

    expect(first).not.toContain('Hotel#2026');
    expect(first).not.toBe(second);
    expect(await verifyPassword('Hotel#2026', first)).toBe(true);
    expect(await verifyPassword('Hotel#2027', first)).toBe(false);
    expect(await verifyPassword('Hotel#2026', 'not-a-hash')).toBe(false);
  });
});
