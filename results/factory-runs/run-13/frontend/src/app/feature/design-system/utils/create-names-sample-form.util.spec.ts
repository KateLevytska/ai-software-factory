import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { createNamesSampleForm } from './create-names-sample-form.util';

describe('createNamesSampleForm', () => {
  it('F-16 AC-1: holds the values given, valid for a name and refused for a name with a digit', () => {
    const [valid, invalid] = TestBed.runInInjectionContext(() => [
      createNamesSampleForm('Олена', 'Іваненко'),
      createNamesSampleForm('Jon3', 'Іваненко'),
    ]);
    expect(valid().valid()).toBe(true);
    expect(valid.firstName().value()).toBe('Олена');
    expect(invalid.firstName().errors()[0].kind).toBe(AccountErrorKind.FirstNameFormat);
  });
});
