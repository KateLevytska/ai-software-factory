import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, disabled, form } from '@angular/forms/signals';
import { Checkbox } from './checkbox';

const WORDS = "Запам'ятати мене";

@Component({
  imports: [Checkbox, FormField],
  template: `<ht-checkbox [formField]="staffForm.remember">{{ words }}</ht-checkbox>`,
})
class FormHost {
  protected readonly words = WORDS;
  readonly off = signal(false);
  private readonly model = signal({ remember: false });
  readonly staffForm = form(this.model, path => disabled(path.remember, () => this.off()));
  readonly remember = () => this.model().remember;
}

describe('Checkbox', () => {
  let fixture: ComponentFixture<FormHost>;
  let element: HTMLElement;

  const findInput = () => element.querySelector('input[type="checkbox"]') as HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FormHost] }).compileComponents();
    fixture = TestBed.createComponent(FormHost);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-05 AC-1: draws the template — a label around the box, the input laid over it and its words', () => {
    const label = element.querySelector('label') as HTMLElement;
    expect(label.className).toContain('min-h-control');
    expect(label.textContent).toContain(WORDS);
    expect(findInput().className).toContain('peer');
    expect(element.querySelector('div.size-6')?.className).toContain('peer-checked:bg-primary');
    expect(element.querySelector('svg use')?.getAttribute('href')).toContain('/check.svg#icon');
  });

  it('F-05 AC-1: its words are the accessible name of the box', () => {
    expect(findInput().labels?.[0]?.textContent).toContain(WORDS);
  });

  it('F-05 AC-1: choosing it sets the bound form field, choosing again clears it', async () => {
    findInput().click();
    await fixture.whenStable();
    expect(fixture.componentInstance.remember()).toBe(true);
    expect(findInput().checked).toBe(true);
    findInput().click();
    await fixture.whenStable();
    expect(fixture.componentInstance.remember()).toBe(false);
  });

  it('F-05 AC-1: a disabled field cannot be chosen', async () => {
    fixture.componentInstance.off.set(true);
    await fixture.whenStable();
    expect(findInput().disabled).toBe(true);
  });
});
