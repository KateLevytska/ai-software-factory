import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { applyPasswordMatchRules } from '@shared/validators/credentials.validator';
import { PasswordStrength } from '@shared/models/password-strength.enum';
import { PasswordField } from './password-field';
import { PASSWORD_FIELD_TEXT } from './password-field.constants';

@Component({
  imports: [PasswordField, FormField],
  template: `<ht-password-field
    label="Password"
    autocomplete="new-password"
    [showRequirements]="true"
    [showStrength]="true"
    [formField]="hostForm.password"
  />`,
})
class Host {
  readonly model = signal({ password: 'Hotel#2026' });
  readonly hostForm = form(this.model);
}

describe('PasswordField', () => {
  let fixture: ComponentFixture<Host>;
  let field: HTMLInputElement;
  let toggle: HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    field = fixture.nativeElement.querySelector('input');
    toggle = fixture.nativeElement.querySelector('button');
  });

  it('is masked by default and keeps the autocomplete hint', () => {
    expect(field.type).toBe('password');
    expect(field.getAttribute('autocomplete')).toBe('new-password');
    expect(toggle.getAttribute('aria-label')).toBe(PASSWORD_FIELD_TEXT.showPassword);
  });

  it('shows and hides the password with the toggle', async () => {
    toggle.click();
    await fixture.whenStable();
    expect(field.type).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe(PASSWORD_FIELD_TEXT.hidePassword);
    expect(toggle.hasAttribute('aria-pressed')).toBe(false);
    toggle.click();
    await fixture.whenStable();
    expect(field.type).toBe('password');
  });

  it('writes typed text back to the form model', async () => {
    field.value = 'Changed#2026';
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.model().password).toBe('Changed#2026');
  });

  it('hides the toggle while the field is empty', async () => {
    fixture.componentInstance.model.set({ password: '' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('lists the requirements and marks the met ones', () => {
    const items: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('li'));
    expect(items).toHaveLength(5);
    expect(items.every(item => item.classList.contains('text-success'))).toBe(true);
  });

  it('shows the strength next to the label, not under the field', () => {
    const aside: HTMLElement | null = fixture.nativeElement.querySelector('[fieldAside]');
    expect(aside?.parentElement?.querySelector('label')).not.toBeNull();
    expect(aside?.textContent).toContain(PASSWORD_FIELD_TEXT.strength[PasswordStrength.Medium]);
    expect(fixture.nativeElement.querySelector('meter')).toBeNull();
  });

  it('shows no strength while the field is empty', async () => {
    fixture.componentInstance.model.set({ password: '' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[fieldAside]')).toBeNull();
  });
});

@Component({
  imports: [PasswordField, FormField],
  template: `<ht-password-field
    label="Confirm password"
    autocomplete="new-password"
    [showMatch]="true"
    [formField]="hostForm.confirm"
  />`,
})
class ConfirmHost {
  readonly model = signal({ password: 'Hotel#2026', confirm: 'Hotel#2027' });
  readonly hostForm = form(this.model, path =>
    applyPasswordMatchRules(path.confirm, path.password, {
      required: 'Required.',
      invalid: 'Differs.',
    })
  );
}

describe('PasswordField as the confirm field', () => {
  let fixture: ComponentFixture<ConfirmHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmHost] }).compileComponents();
    fixture = TestBed.createComponent(ConfirmHost);
    await fixture.whenStable();
  });

  it('shows the match line, not met while the passwords differ', () => {
    const line: HTMLElement = fixture.nativeElement.querySelector('li');
    expect(line.textContent).toContain(PASSWORD_FIELD_TEXT.match);
    expect(line.classList.contains('text-success')).toBe(false);
  });

  it('marks the line met once the passwords match', async () => {
    fixture.componentInstance.model.set({ password: 'Hotel#2026', confirm: 'Hotel#2026' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('li').classList.contains('text-success')).toBe(true);
  });

  it('turns the line red after the field is left, without repeating it as a message', async () => {
    const field: HTMLInputElement = fixture.nativeElement.querySelector('input');
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('li').classList.contains('text-danger')).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('Differs.');
  });
});
