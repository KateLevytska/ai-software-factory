import { describe, it, expect } from 'vitest';
import { Role } from '@shared/api/generated/api-models';
import { buildSession, findField, submitForm, typeInto } from './form-fixtures';

describe('form fixtures', () => {
  it('finds a field by its name, types into it and submits its form', () => {
    const element = document.createElement('div');
    element.innerHTML = '<form><input placeholder="E-mail" /></form>';
    let submitted = false;
    element.querySelector('form')?.addEventListener('submit', () => (submitted = true));
    typeInto(element, 'E-mail', 'a@b.ua');
    submitForm(element);
    expect((findField(element, 'E-mail') as HTMLInputElement).value).toBe('a@b.ua');
    expect(submitted).toBe(true);
    expect(() => findField(element, 'Інше')).toThrow();
    expect(buildSession(Role.Admin).user.role).toBe(Role.Admin);
  });
});
