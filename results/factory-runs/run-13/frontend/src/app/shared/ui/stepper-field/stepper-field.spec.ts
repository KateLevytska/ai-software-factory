import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import type { PluralWords } from '@shared/models/plural-words.model';
import { StepperField } from './stepper-field';

const LABEL = 'Гості';
const GUESTS: PluralWords = {
  zero: 'гостей',
  one: 'гість',
  two: 'гості',
  few: 'гості',
  many: 'гостей',
  other: 'гостя',
};

describe('StepperField', () => {
  let fixture: ComponentFixture<StepperField>;
  let element: HTMLElement;

  const readValue = () =>
    element.querySelector('output')?.textContent?.replaceAll(NO_BREAK_SPACE, ' ');
  const findButton = (name: string) =>
    element.querySelector(`button[aria-label="${name}"]`) as HTMLButtonElement;

  async function render(inputs: Record<string, unknown>) {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StepperField],
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    fixture = TestBed.createComponent(StepperField);
    element = fixture.nativeElement;
    await render({ label: LABEL, min: 1, max: 15, units: GUESTS, value: 2 });
  });

  it('F-05 AC-1: draws the template — a named group with minus, the value and plus, and a hint and an error line', () => {
    expect(element.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe(LABEL);
    expect(element.querySelectorAll('button.size-control')).toHaveLength(2);
    expect(element.querySelector('output')?.className).toContain('h-control');
    expect(element.querySelector('p.min-h-5')).not.toBeNull();
    expect(element.querySelector('[role="alert"]')?.className).toContain(
      'group-aria-invalid:block'
    );
  });

  it('F-05 AC-2: shows the value with its noun in the plural of the locale, never a bare number', async () => {
    expect(readValue()).toBe('2 гості');
    await render({ value: 1 });
    expect(readValue()).toBe('1 гість');
    await render({ value: 5 });
    expect(readValue()).toBe('5 гостей');
    await render({ value: 21 });
    expect(readValue()).toBe('21 гість');
  });

  it('F-21 AC-3: from `plusFrom` on the value reads «3+» with the noun of «and more» @BKG-RES-001', async () => {
    await render({ units: GUESTS, plusFrom: 3, value: 2 });
    expect(readValue()).toBe('2 гості');
    await render({ value: 3 });
    expect(readValue()).toBe('3+ гостей');
  });

  it('F-21 AC-3: the value 0 reads as its own words when 0 means «not chosen» @BKG-RES-001', async () => {
    await render({ min: 0, zeroText: 'Усі гості', value: 0 });
    expect(readValue()).toBe('Усі гості');
    await render({ value: 1 });
    expect(readValue()).toBe('1 гість');
  });

  it('F-05 AC-2: plus and minus change the value by one', async () => {
    findButton('Більше').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(3);
    findButton('Менше').click();
    findButton('Менше').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(1);
  });

  it('F-05 AC-2: stops at its limits: the button of a limit is disabled and the value stays', async () => {
    await render({ value: 1 });
    expect(findButton('Менше').disabled).toBe(true);
    expect(findButton('Більше').disabled).toBe(false);
    await render({ value: 15 });
    expect(findButton('Більше').disabled).toBe(true);
    findButton('Більше').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(15);
  });

  it('F-05 AC-2: a disabled field disables both buttons', async () => {
    await render({ disabled: true });
    expect(findButton('Менше').disabled).toBe(true);
    expect(findButton('Більше').disabled).toBe(true);
    expect(element.querySelector('div.group')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('F-05 AC-1: shows its error once touched, linked to the group by aria-describedby', async () => {
    const errors = [{ kind: 'range', message: 'Гостей: від 1 до 15' }];
    await render({ errors, touched: true });
    const alert = element.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent?.trim()).toBe('Гостей: від 1 до 15');
    expect(element.querySelector('div.group')?.getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('[role="group"]')?.getAttribute('aria-describedby')).toBe(
      alert.id
    );
  });
});
