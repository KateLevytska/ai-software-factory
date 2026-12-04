import { describe, it, expect } from 'vitest';
import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { validateServerRefusal, type ServerRefusal } from './validate-server-refusal.validator';

describe('validateServerRefusal', () => {
  const setup = (refusal: ServerRefusal | null) => {
    const model = signal({ email: 'a@b.ua' });
    const refused = signal(refusal);
    const fields = form(model, path => validateServerRefusal(path.email, () => refused()), {
      injector: TestBed.inject(Injector),
    });
    return { model, refused, fields };
  };
  const REFUSAL: ServerRefusal = {
    sentValue: 'a@b.ua',
    error: { kind: 'server', message: 'Вкажіть e-mail у форматі name@domain.ua' },
  };

  it('F-14 AC-3: shows the refusal at the field while it holds the value that was sent', () => {
    const { fields } = setup(REFUSAL);
    expect(
      fields
        .email()
        .errors()
        .map(error => error.message)
    ).toEqual([REFUSAL.error.message]);
    expect(fields.email().invalid()).toBe(true);
  });

  it('F-14 AC-3: clears it once the person changes the field, and shows it again for the same value', () => {
    const { fields, model } = setup(REFUSAL);
    model.set({ email: 'other@b.ua' });
    expect(fields.email().errors()).toEqual([]);
    model.set({ email: 'a@b.ua' });
    expect(fields.email().errors()).toHaveLength(1);
  });

  it('F-14 AC-3: shows nothing while the server refused nothing', () => {
    const { fields, refused } = setup(null);
    expect(fields.email().invalid()).toBe(false);
    refused.set(REFUSAL);
    expect(fields.email().invalid()).toBe(true);
  });

  it('F-34 AC-4: compares a list by its values joined by commas and a choice not made as empty', () => {
    const model = signal<{ ids: string[]; zone: string | null }>({ ids: ['a', 'b'], zone: null });
    const buildRefusal = (sentValue: string): ServerRefusal => ({
      sentValue,
      error: { kind: 'x', message: 'Оберіть інших' },
    });
    const buildListRefusal = () => buildRefusal('a,b');
    const buildEmptyRefusal = () => buildRefusal('');
    const fields = form(
      model,
      path => {
        validateServerRefusal(path.ids, buildListRefusal);
        validateServerRefusal(path.zone, buildEmptyRefusal);
      },
      { injector: TestBed.inject(Injector) }
    );

    expect(fields.ids().errors()).toHaveLength(1);
    expect(fields.zone().errors()).toHaveLength(1);
    model.set({ ids: ['a'], zone: 'Europe/Kyiv' });
    expect(fields.ids().errors()).toEqual([]);
    expect(fields.zone().errors()).toEqual([]);
  });
});
