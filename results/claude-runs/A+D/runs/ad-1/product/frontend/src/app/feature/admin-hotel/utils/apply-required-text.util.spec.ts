import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { SchemaPathTree, form } from '@angular/forms/signals';
import { HOTEL_FORM_TEXT } from '../models/admin-hotel.constants';
import { applyRequiredText } from './apply-required-text.util';

const MOST = 5;
const applyNameRules = (fields: SchemaPathTree<{ name: string }>) =>
  applyRequiredText(fields.name, MOST);

describe('applyRequiredText', () => {
  it('refuses a blank text and a too long one', () => {
    const model = signal({ name: '  ' });
    const checked = TestBed.runInInjectionContext(() => form(model, applyNameRules));
    expect(checked.name().errors()[0]?.message).toBe(HOTEL_FORM_TEXT.required);
    model.set({ name: 'Занадто' });
    expect(checked.name().errors()[0]?.message).toBe(HOTEL_FORM_TEXT.tooLong(MOST));
    model.set({ name: 'Опера' });
    expect(checked.name().valid()).toBe(true);
  });
});
