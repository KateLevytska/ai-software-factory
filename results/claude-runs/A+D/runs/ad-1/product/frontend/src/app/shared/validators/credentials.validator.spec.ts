import { describe, it, expect } from 'vitest';
import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { CredentialErrorKind } from '@shared/models/credential-error-kind.enum';
import {
  applyEmailRules,
  applyNameRules,
  applyPasswordMatchRules,
  applyPasswordRules,
} from './credentials.validator';

const MESSAGES = { required: 'Required.', invalid: 'Invalid.' };

/** A registration form with the credential rules, outside any component. */
function buildForm(email: string, password: string, name = 'Олена') {
  const model = signal({ email, password, name });
  return form(
    model,
    path => {
      applyEmailRules(path.email, MESSAGES);
      applyPasswordRules(path.password, MESSAGES);
      applyNameRules(path.name, MESSAGES);
    },
    { injector: TestBed.inject(Injector) }
  );
}

describe('credentials rules', () => {
  it('BKG-AUTH-002: rejects an e-mail without a domain and accepts a full one', () => {
    expect(buildForm('guest@hotel', 'Hotel#2026').email().valid()).toBe(false);
    expect(buildForm('guest@hotel.ua', 'Hotel#2026').email().valid()).toBe(true);
  });

  it('BKG-AUTH-003: rejects weak passwords and accepts a strong one', () => {
    for (const weak of ['password1', '12345678', 'Hotel#2026Hotel#2026'])
      expect(buildForm('guest@hotel.ua', weak).password().valid()).toBe(false);
    expect(buildForm('guest@hotel.ua', 'Hotel#2026').password().valid()).toBe(true);
  });

  it('BKG-AUTH-003: accepts every special character of the set, ~ and ` included', () => {
    expect(buildForm('guest@hotel.ua', 'Hotel~2026').password().valid()).toBe(true);
    expect(buildForm('guest@hotel.ua', 'Hotel`2026').password().valid()).toBe(true);
  });

  it('DEF-ACC-06: accepts Latin and Cyrillic names and rejects digits', () => {
    expect(buildForm('guest@hotel.ua', 'Hotel#2026', "O'Neil").name().valid()).toBe(true);
    expect(buildForm('guest@hotel.ua', 'Hotel#2026', 'Ґанна-Марія').name().valid()).toBe(true);
    expect(buildForm('guest@hotel.ua', 'Hotel#2026', 'Anna2').name().valid()).toBe(false);
  });

  it('reports an empty field with the required message', () => {
    expect(buildForm('', 'Hotel#2026').email().errors()[0]?.message).toBe('Required.');
  });

  it('DEF-ACC-04: the confirm field must equal the new password', () => {
    const buildConfirm = (confirm: string) =>
      form(
        signal({ password: 'Hotel#2026', confirm }),
        path => applyPasswordMatchRules(path.confirm, path.password, MESSAGES),
        { injector: TestBed.inject(Injector) }
      );
    expect(buildConfirm('Hotel#2027').confirm().errors()[0]?.kind).toBe(
      CredentialErrorKind.PasswordMismatch
    );
    expect(buildConfirm('Hotel#2026').confirm().valid()).toBe(true);
    expect(buildConfirm('').confirm().errors()[0]?.message).toBe('Required.');
  });
});
