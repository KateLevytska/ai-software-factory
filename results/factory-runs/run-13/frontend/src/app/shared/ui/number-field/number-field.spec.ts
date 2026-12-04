import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import type { PluralWords } from '@shared/models/plural-words.model';
import { NumberField } from './number-field';

const LABEL = 'Ціна за ніч';
const GUESTS: PluralWords = {
  zero: 'гостей',
  one: 'гість',
  two: 'гості',
  few: 'гості',
  many: 'гостей',
  other: 'гостя',
};

describe('NumberField', () => {
  let fixture: ComponentFixture<NumberField>;
  let element: HTMLElement;

  const findInput = () => element.querySelector('input') as HTMLInputElement;
  const readShown = () => findInput().value.replaceAll(NO_BREAK_SPACE, ' ');

  async function render(inputs: Record<string, unknown>) {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  async function type(text: string) {
    findInput().value = text;
    findInput().dispatchEvent(new Event('input'));
    findInput().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NumberField],
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    fixture = TestBed.createComponent(NumberField);
    element = fixture.nativeElement;
    await render({ label: LABEL });
  });

  it('F-05 AC-1: draws the template — the label inside the empty frame, the input, a hint line and an error line', async () => {
    await render({ hint: 'за одну добу' });
    expect(findInput().className).toContain('h-control');
    expect(findInput().getAttribute('aria-label')).toBe(LABEL);
    expect(element.querySelector('span[aria-hidden="true"]')?.textContent).toBe(LABEL);
    expect(element.querySelector('span.sr-only')?.textContent).toBe(LABEL);
    expect(element.querySelector('p.min-h-5')?.textContent?.trim()).toBe('за одну добу');
  });

  it('F-41 AC-1: the frame the empty field lies in is its own white surface, so the word inside reads on canvas', () => {
    const frame = findInput().closest('span.relative') as HTMLElement;
    for (const name of ['bg-canvas', 'on-canvas', 'rounded-control'])
      expect(frame.classList.contains(name)).toBe(true);
    expect(frame.querySelector('span[aria-hidden="true"]')?.textContent).toBe(LABEL);
  });

  it('F-05 AC-2: the label goes once the field has a value, the sr-only name stays', async () => {
    await render({ value: 2200 });
    expect(element.querySelector('span[aria-hidden="true"]')).toBeNull();
    expect(element.querySelector('span.sr-only')?.textContent).toBe(LABEL);
  });

  it('F-05 AC-2: shows the value with its unit in words', async () => {
    await render({ units: '₴ за ніч', value: 2200 });
    expect(readShown()).toContain('2 200');
    expect(readShown()).toContain('₴ за ніч');
  });

  it('F-05 AC-2: the unit follows the plural of the locale as the value changes', async () => {
    await render({ units: GUESTS, value: 2 });
    expect(readShown()).toBe('2 гості');
    await render({ value: 5 });
    expect(readShown()).toBe('5 гостей');
  });

  it('F-05 AC-2: stops at its limits: a number past the maximum becomes the maximum', async () => {
    await render({ min: 1, max: 15, units: GUESTS });
    await type('99');
    expect(fixture.componentInstance.value()).toBe(15);
    await type('0');
    expect(fixture.componentInstance.value()).toBe(1);
  });

  it('F-05 AC-1: shows its error once touched, linked to the input', async () => {
    await render({ errors: [{ kind: 'required', message: 'Вкажіть ціну числом' }], touched: true });
    const alert = element.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent?.trim()).toBe('Вкажіть ціну числом');
    expect(element.querySelector('div.group')?.getAttribute('aria-invalid')).toBe('true');
    expect(findInput().getAttribute('aria-describedby')).toBe(alert.id);
  });

  it('F-05 AC-1: a disabled field cannot be typed in', async () => {
    await render({ disabled: true });
    expect(element.querySelector('div.group')?.getAttribute('aria-disabled')).toBe('true');
    expect(findInput().disabled).toBe(true);
  });
});
