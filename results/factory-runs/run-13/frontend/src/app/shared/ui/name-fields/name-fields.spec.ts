import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { PersonNameField } from '@shared/validators/person-name-field.enum';
import { validatePersonName } from '@shared/validators/person-name.validator';
import { NameFields } from './name-fields';

@Component({
  imports: [NameFields],
  template: `<ht-name-fields [firstName]="names.firstName" [lastName]="names.lastName" />`,
})
class Host {
  readonly model = signal({ firstName: '', lastName: '' });
  readonly names = form(this.model, path => {
    validatePersonName(path.firstName, PersonNameField.First);
    validatePersonName(path.lastName, PersonNameField.Last);
  });
}

describe('NameFields', () => {
  let host: Host;
  let element: HTMLElement;
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const findInput = (name: string) =>
    element.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-16 AC-1: draws the first name and the last name in two columns from sm, tops aligned, each with its example as the hint', () => {
    const grid = element.querySelector('div.grid') as HTMLElement;
    for (const name of ['grid', 'items-start', 'gap-x-4', 'sm:grid-cols-2'])
      expect(grid.classList.contains(name)).toBe(true);
    const hints = Array.from(element.querySelectorAll('p.min-h-5')).map(hint => hint.textContent);
    expect(hints).toContain(ACCOUNT_FIELD_TEXT.firstNameHint);
    expect(hints).toContain(ACCOUNT_FIELD_TEXT.lastNameHint);
  });

  it('F-16 AC-1: writes what is typed into the form’s first and last name', async () => {
    findInput(ACCOUNT_FIELD_TEXT.firstName).value = 'Олена';
    findInput(ACCOUNT_FIELD_TEXT.firstName).dispatchEvent(new Event('input'));
    findInput(ACCOUNT_FIELD_TEXT.lastName).value = 'Іваненко';
    findInput(ACCOUNT_FIELD_TEXT.lastName).dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(host.model()).toEqual({ firstName: 'Олена', lastName: 'Іваненко' });
  });

  it('F-16 AC-2: shows each name’s own error under it once the field is left', async () => {
    findInput(ACCOUNT_FIELD_TEXT.firstName).value = 'Jon3';
    findInput(ACCOUNT_FIELD_TEXT.firstName).dispatchEvent(new Event('input'));
    findInput(ACCOUNT_FIELD_TEXT.firstName).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(host.names.firstName().errors()[0].kind).toBe(AccountErrorKind.FirstNameFormat);
    const alerts = Array.from(element.querySelectorAll('p[role="alert"]')).map(
      alert => alert.textContent
    );
    expect(alerts[0]).toContain('Ім');
    expect(alerts[1]).toBe('');
  });
});
