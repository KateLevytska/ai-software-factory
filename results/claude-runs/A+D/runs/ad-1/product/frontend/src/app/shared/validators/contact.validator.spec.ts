import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SchemaPath, form } from '@angular/forms/signals';
import { applyCodeRules, applyPhoneRules } from './contact.validator';

/** Whether the value passes the rules applied to a one-field form. */
function isValid(value: string, rules: (path: SchemaPath<string>) => void): boolean {
  return TestBed.runInInjectionContext(() => form(signal(value), rules)().valid());
}

const applyOptionalPhone = (path: SchemaPath<string>) => applyPhoneRules(path, { optional: true });
const applyRequiredPhone = (path: SchemaPath<string>) => applyPhoneRules(path, { optional: false });

describe('contact validators', () => {
  it('a phone of the product country, optional when the form says so @DEF-ACC-10', () => {
    expect(isValid('', applyOptionalPhone)).toBe(true);
    expect(isValid('0501234567', applyOptionalPhone)).toBe(false);
    expect(isValid('+380501234567', applyOptionalPhone)).toBe(true);
    expect(isValid('', applyRequiredPhone)).toBe(false);
  });

  it('a code of the product digits @DEF-ACC-07', () => {
    expect(isValid('12345', applyCodeRules)).toBe(false);
    expect(isValid('123456', applyCodeRules)).toBe(true);
  });
});
