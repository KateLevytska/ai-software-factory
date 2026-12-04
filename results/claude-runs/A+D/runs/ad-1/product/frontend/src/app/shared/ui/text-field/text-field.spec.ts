import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form, required } from '@angular/forms/signals';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { TextField } from './text-field';

@Component({
  imports: [TextField, FormField],
  template: `<ht-text-field
    label="E-mail"
    hint="name@domain.ua"
    [type]="type"
    [formField]="hostForm.email"
  />`,
})
class Host {
  readonly type = TextFieldType.Email;
  readonly model = signal({ email: 'guest@hotel.ua' });
  readonly hostForm = form(this.model, path => required(path.email, { message: 'Required.' }));
}

@Component({
  imports: [TextField, FormField],
  template: `<ht-text-field label="Місто" [labels]="labels" [formField]="hostForm.city" />`,
})
class HiddenLabelHost {
  readonly labels = FieldLabels.Hidden;
  readonly model = signal({ city: '' });
  readonly hostForm = form(this.model);
}

describe('TextField', () => {
  let fixture: ComponentFixture<Host>;
  let field: HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host, HiddenLabelHost] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    field = fixture.nativeElement.querySelector('input');
  });

  it('shows the label, the type and the bound value', () => {
    expect(fixture.nativeElement.querySelector('label')?.textContent).toContain('E-mail');
    expect(field.type).toBe('email');
    expect(field.value).toBe('guest@hotel.ua');
  });

  it('names itself by its placeholder and keeps the label for screen readers when labels are hidden', async () => {
    const hidden = TestBed.createComponent(HiddenLabelHost);
    await hidden.whenStable();
    const element: HTMLElement = hidden.nativeElement;
    expect(element.querySelector('input')?.getAttribute('placeholder')).toBe('Місто');
    expect(element.querySelector('label')?.classList).toContain('sr-only');
    expect(element.querySelector('label')?.textContent).toContain('Місто');
  });

  it('writes typed text back to the form model', async () => {
    field.value = 'staff@hotel.ua';
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.model().email).toBe('staff@hotel.ua');
  });

  it('shows the form error once the field is left', async () => {
    field.value = '';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Required.');
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });
});
