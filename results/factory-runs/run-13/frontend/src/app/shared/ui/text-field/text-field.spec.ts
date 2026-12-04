import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { validateEmail } from '@shared/validators/email.validator';
import { TextField } from './text-field';

const LABEL = 'Електронна пошта';
const HINT = 'наприклад, username@domain.com';
const FORMAT_ERROR = 'Вкажіть e-mail у форматі name@domain.ua';

@Component({
  imports: [TextField, FormField],
  template: `<ht-text-field [formField]="loginForm.email" [label]="label" [hint]="hint" />`,
})
class FormHost {
  protected readonly label = LABEL;
  protected readonly hint = HINT;
  private readonly model = signal({ email: '' });
  readonly loginForm = form(this.model, path => validateEmail(path.email));
  readonly email = () => this.model().email;
}

describe('TextField', () => {
  let fixture: ComponentFixture<TextField>;
  let element: HTMLElement;

  const findInput = () => element.querySelector('input') as HTMLInputElement;
  const findRoot = () => element.querySelector('div.group') as HTMLElement;
  const findErrorLine = () => element.querySelector('[role="alert"]') as HTMLElement;

  async function render(inputs: Record<string, unknown> = {}) {
    fixture.componentRef.setInput('label', LABEL);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TextField] }).compileComponents();
    fixture = TestBed.createComponent(TextField);
    // The label is required: a fixture without it would fail every other fixture's stabilisation.
    fixture.componentRef.setInput('label', LABEL);
    element = fixture.nativeElement;
  });

  it('F-03 AC-1: draws the template — a label inside the frame, the input, a hint line and an error line', async () => {
    await render({ hint: HINT });
    expect(element.querySelector('label > input.h-control')).not.toBeNull();
    expect(element.querySelector('label > span')?.textContent).toBe(LABEL);
    expect(element.querySelector('p.min-h-5')?.textContent?.trim()).toBe(HINT);
    expect(findErrorLine().className).toContain('group-aria-invalid:block');
    expect(findInput().type).toBe(TextFieldType.Email);
  });

  it('F-14 AC-1: the white frame is the label wrapper itself, so the words inside the empty field lie on canvas, not on the scrim behind it', async () => {
    await render();
    const frame = element.querySelector('label') as HTMLLabelElement;
    for (const name of ['bg-canvas', 'on-canvas', 'rounded-control'])
      expect(frame.classList.contains(name)).toBe(true);
    expect(frame.querySelector('span[aria-hidden="true"]')?.classList.contains('on-canvas')).toBe(
      true
    );
  });

  it('F-03 AC-1: takes its kind of text from the type input', async () => {
    await render({ type: TextFieldType.Tel });
    expect(findInput().type).toBe('tel');
  });

  it('F-03 AC-2: keeps its accessible name while labels are hidden, empty or filled', async () => {
    await render();
    expect(findInput().getAttribute('aria-label')).toBe(LABEL);
    await render({ value: 'olena@mail.com' });
    expect(findInput().getAttribute('aria-label')).toBe(LABEL);
    expect(findInput().value).toBe('olena@mail.com');
    // The words inside the empty frame are only for the eye: screen readers read the sr-only label.
    expect(element.querySelector('label > span.sr-only')?.textContent).toBe(LABEL);
    expect(element.querySelector('label > span[aria-hidden="true"]')?.textContent).toBe(LABEL);
  });

  it('F-03 AC-2: shows no error before the field is touched, then the error linked by aria-describedby', async () => {
    const errors = [{ kind: 'email', message: FORMAT_ERROR }];
    await render({ hint: HINT, errors });
    expect(findRoot().getAttribute('aria-invalid')).toBeNull();
    expect(findInput().getAttribute('aria-describedby')).toBe(element.querySelector('p')?.id);

    await render({ touched: true });
    expect(findRoot().getAttribute('aria-invalid')).toBe('true');
    expect(findErrorLine().textContent?.trim()).toBe(FORMAT_ERROR);
    expect(findInput().getAttribute('aria-describedby')).toBe(findErrorLine().id);
    expect(findInput().getAttribute('aria-invalid')).toBe('true');
  });

  it('F-03 AC-2: an error without words still tells what to do', async () => {
    await render({ touched: true, errors: [{ kind: 'x' }] });
    expect(findErrorLine().textContent).toContain('Перевірте значення');
  });

  it('F-03 AC-1: is off when disabled: the root says so and the input cannot be used', async () => {
    await render({ disabled: true });
    expect(findRoot().getAttribute('aria-disabled')).toBe('true');
    expect(findInput().disabled).toBe(true);
  });

  it('F-14 AC-2 @BKG-AUTH-002: shows the error while the text is typed, before the field is left', async () => {
    const host = TestBed.createComponent(FormHost);
    await host.whenStable();
    const field = host.nativeElement.querySelector('input') as HTMLInputElement;
    field.focus();
    field.value = 'guest@hotel';
    field.dispatchEvent(new Event('input'));
    await host.whenStable();
    expect(document.activeElement).toBe(field);
    expect(host.nativeElement.querySelector('[role="alert"]').textContent.trim()).toBe(
      FORMAT_ERROR
    );
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });

  it('F-03 AC-2: reports the typed value and the touch through the bound Signal Forms field', async () => {
    const host = TestBed.createComponent(FormHost);
    await host.whenStable();
    const field = host.nativeElement.querySelector('input') as HTMLInputElement;
    field.value = 'guest@hotel';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await host.whenStable();
    expect(host.componentInstance.email()).toBe('guest@hotel');
    expect(host.nativeElement.querySelector('[role="alert"]').textContent.trim()).toBe(
      FORMAT_ERROR
    );
    expect(host.nativeElement.querySelector('div.group').getAttribute('aria-invalid')).toBe('true');
  });
});
