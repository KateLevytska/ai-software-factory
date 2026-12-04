import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { submitValidForm } from './submit-valid-form.util';

describe('submitValidForm', () => {
  const buildForm = (value: string) =>
    TestBed.runInInjectionContext(() => form(signal({ name: value }), path => required(path.name)));

  it('F-17 AC-3: runs nothing and marks the fields touched while the form is invalid', async () => {
    const named = buildForm('');
    let emitted = 0;
    await submitValidForm(named, () => emitted++);

    expect(emitted).toBe(0);
    expect(named.name().touched()).toBe(true);
  });

  it('F-17 AC-1: runs once the form is valid', async () => {
    let emitted = 0;
    await submitValidForm(buildForm('Олена'), () => emitted++);

    expect(emitted).toBe(1);
  });
});
