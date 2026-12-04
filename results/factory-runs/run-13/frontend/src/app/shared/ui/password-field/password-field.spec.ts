import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { validatePassword } from '@shared/validators/password.validator';
import { PasswordField } from './password-field';
import { PASSWORD_FIELD_TEXT } from './password-field.constants';

const LABEL = 'Пароль';

@Component({
  imports: [PasswordField, FormField],
  template: `<form (submit)="submitted.set(submitted() + 1)">
    <ht-password-field [formField]="loginForm.password" label="Пароль" />
  </form>`,
})
class FormHost {
  readonly submitted = signal(0);
  private readonly model = signal({ password: '' });
  readonly loginForm = form(this.model, path => validatePassword(path.password));
  readonly password = () => this.model().password;
}

describe('PasswordField', () => {
  let fixture: ComponentFixture<PasswordField>;
  let element: HTMLElement;

  const findInput = () => element.querySelector('input') as HTMLInputElement;
  const findToggle = () => element.querySelector('button') as HTMLButtonElement;
  const findRoot = () => element.querySelector('div.group') as HTMLElement;

  async function render(inputs: Record<string, unknown> = {}) {
    fixture.componentRef.setInput('label', LABEL);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PasswordField] }).compileComponents();
    fixture = TestBed.createComponent(PasswordField);
    // The label is required: a fixture without it would fail every other fixture's stabilisation.
    fixture.componentRef.setInput('label', LABEL);
    element = fixture.nativeElement;
  });

  it('F-14 AC-1: the white frame is its own surface, so the words inside the empty field lie on canvas, not on the scrim behind it', async () => {
    await render();
    const frame = element.querySelector('label > span.relative') as HTMLElement;
    for (const name of ['bg-canvas', 'on-canvas', 'rounded-control'])
      expect(frame.classList.contains(name)).toBe(true);
    expect(frame.querySelector('span.absolute')?.textContent).toBe(LABEL);
  });

  it('F-03 AC-1: draws the template — a masked input under its label and a toggle button with an eye', async () => {
    await render();
    expect(findInput().type).toBe('password');
    expect(findInput().className).toContain('pr-12');
    expect(element.querySelector('label > span.relative > span')?.textContent).toBe(LABEL);
    expect(findToggle().querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/eye.svg#icon'
    );
  });

  it('F-03 AC-2: the toggle is there only once the field has a value (the root carries data-filled)', async () => {
    await render();
    expect(findRoot().hasAttribute('data-filled')).toBe(false);
    await render({ value: 'Secret#2024' });
    expect(findRoot().hasAttribute('data-filled')).toBe(true);
  });

  it('F-03 AC-2: the toggle shows and hides the value and renames itself, and never submits', async () => {
    await render({ value: 'Secret#2024' });
    expect(findToggle().type).toBe('button');
    expect(findToggle().getAttribute('aria-label')).toBe(PASSWORD_FIELD_TEXT.showPassword);

    findToggle().click();
    await fixture.whenStable();
    expect(findInput().type).toBe('text');
    expect(findToggle().getAttribute('aria-label')).toBe(PASSWORD_FIELD_TEXT.hidePassword);
    expect(findToggle().querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/eye-slash.svg#icon'
    );

    findToggle().click();
    await fixture.whenStable();
    expect(findInput().type).toBe('password');
  });

  it('F-03 AC-2: pressing the toggle inside a form submits nothing', async () => {
    const host = TestBed.createComponent(FormHost);
    await host.whenStable();
    const field = host.nativeElement.querySelector('input') as HTMLInputElement;
    field.value = 'Secret#2024';
    field.dispatchEvent(new Event('input'));
    await host.whenStable();
    (host.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await host.whenStable();
    expect(host.componentInstance.submitted()).toBe(0);
    expect(host.componentInstance.password()).toBe('Secret#2024');
  });

  it('F-14 AC-2 @BKG-AUTH-003: shows the error while the password is typed, before the field is left', async () => {
    const host = TestBed.createComponent(FormHost);
    await host.whenStable();
    const field = host.nativeElement.querySelector('input') as HTMLInputElement;
    field.focus();
    field.value = 'password1';
    field.dispatchEvent(new Event('input'));
    await host.whenStable();
    expect(document.activeElement).toBe(field);
    expect(host.nativeElement.querySelector('[role="alert"]').textContent.trim()).toContain(
      'Пароль: 8–16 символів'
    );
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });

  it('F-03 AC-2: keeps its accessible name and shows its error once touched, linked by aria-describedby @BKG-AUTH-003', async () => {
    const message = 'Пароль: 8–16 символів, велика й мала латинські літери, цифра і спецсимвол';
    await render({ errors: [{ kind: 'password', message }] });
    expect(findInput().getAttribute('aria-label')).toBe(LABEL);
    expect(findRoot().getAttribute('aria-invalid')).toBeNull();

    await render({ touched: true });
    const errorLine = element.querySelector('[role="alert"]') as HTMLElement;
    expect(findRoot().getAttribute('aria-invalid')).toBe('true');
    expect(errorLine.textContent?.trim()).toBe(message);
    expect(findInput().getAttribute('aria-describedby')).toBe(errorLine.id);
  });

  it('F-03 AC-1: a disabled field disables the input and its toggle', async () => {
    await render({ value: 'x', disabled: true });
    expect(findRoot().getAttribute('aria-disabled')).toBe('true');
    expect(findInput().disabled).toBe(true);
    expect(findToggle().disabled).toBe(true);
  });

  it('F-16 AC-1: puts the classes a screen gives it on its root, after its own', async () => {
    await render({ class: 'mt-3' });
    expect(findRoot().classList.contains('mt-3')).toBe(true);
    expect(findRoot().classList.contains('flex-col')).toBe(true);
  });
});
