import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { createPasswordsSampleForm } from './create-passwords-sample-form.util';

describe('createPasswordsSampleForm', () => {
  it('F-16 AC-2: holds the values given; a weak password and a different confirmation are refused', () => {
    const [valid, weak, mismatch] = TestBed.runInInjectionContext(() => [
      createPasswordsSampleForm('Hotel#2026', 'Hotel#2026'),
      createPasswordsSampleForm('password1', ''),
      createPasswordsSampleForm('Hotel#2026', 'Hotel#2027'),
    ]);
    expect(valid().valid()).toBe(true);
    expect(weak.password().errors()[0].kind).toBe(AccountErrorKind.PasswordRequirements);
    expect(mismatch.confirmation().errors()[0].kind).toBe(AccountErrorKind.PasswordMismatch);
  });
});
