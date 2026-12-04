import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AccountErrorKind } from './account-error-kind.enum';
import { PersonNameField } from './person-name-field.enum';
import { validatePersonName } from './person-name.validator';

const listKinds = (name: string, field = PersonNameField.First) =>
  TestBed.runInInjectionContext(() => {
    const model = signal({ name });
    return form(model, path => validatePersonName(path.name, field))
      .name()
      .errors()
      .map(error => error.kind);
  });

describe('validatePersonName', () => {
  it('F-02 AC-5: accepts Latin and Cyrillic letters with an apostrophe, a hyphen and a space', () => {
    for (const name of ['Jonson', 'Олена', "О'Коннор", 'Іван-Петро', 'Анна Марія', 'Ґалина'])
      expect(listKinds(name), name).toEqual([]);
  });

  it('F-02 AC-5: refuses digits, symbols and a name shorter or longer than the product allows', () => {
    const { minLength, maxLength } = PRODUCT_CONFIG.accounts.personName;
    for (const name of ['Jon3', 'Анна_', 'A', 'a'.repeat(maxLength + 1)])
      expect(listKinds(name), name).toEqual([AccountErrorKind.FirstNameFormat]);
    expect(listKinds('a'.repeat(minLength))).toEqual([]);
    expect(listKinds('a'.repeat(maxLength))).toEqual([]);
  });

  it('F-02 AC-5: refuses a name that starts or ends with a separator, as the server does', () => {
    for (const name of ['-Анна', 'Анна-', "'Анна", "Анна'", '--', "Анна Марія'", '’Jonson'])
      expect(listKinds(name), name).toEqual([AccountErrorKind.FirstNameFormat]);
    expect(listKinds("О'Коннор-Сміт")).toEqual([]);
  });

  it('F-02 AC-5: asks for a name when the field is empty or blank', () => {
    expect(listKinds('')).toEqual([AccountErrorKind.FirstNameRequired]);
    expect(listKinds('   ')).toEqual([AccountErrorKind.FirstNameRequired]);
  });

  it('F-16 AC-2: the last name says its own words, not the first name’s', () => {
    expect(listKinds('', PersonNameField.Last)).toEqual([AccountErrorKind.LastNameRequired]);
    expect(listKinds('Jon3', PersonNameField.Last)).toEqual([AccountErrorKind.LastNameFormat]);
  });
});
