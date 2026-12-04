import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { AccountErrorKind } from './account-error-kind.enum';
import { validatePhone } from './phone.validator';

const listKinds = (phone: string, isRequired: boolean) =>
  TestBed.runInInjectionContext(() => {
    const model = signal({ phone });
    return form(model, path => validatePhone(path.phone, isRequired))
      .phone()
      .errors()
      .map(error => error.kind);
  });

describe('validatePhone', () => {
  it('F-02 AC-5: accepts the international form of the product’s country', () => {
    expect(listKinds('+380501234567', true)).toEqual([]);
  });

  it('F-02 AC-5: refuses other forms', () => {
    for (const phone of ['0501234567', '+38050123456', '+3805012345678', '+380 50 123 45 67'])
      expect(listKinds(phone, false), phone).toEqual([AccountErrorKind.PhoneFormat]);
  });

  it('F-02 AC-5: takes an empty phone only when the form does not require it', () => {
    expect(listKinds('', false)).toEqual([]);
    expect(listKinds('', true)).toEqual([AccountErrorKind.PhoneRequired]);
  });
});
