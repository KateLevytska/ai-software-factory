import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RatingField } from './rating-field';

const MAX = PRODUCT_CONFIG.fields.ratingMax;

describe('RatingField', () => {
  let fixture: ComponentFixture<RatingField>;
  let element: HTMLElement;

  const findStars = () =>
    [...element.querySelectorAll('button[role="radio"]')] as HTMLButtonElement[];
  const readFilled = () =>
    findStars().filter(star =>
      star.querySelector('use')?.getAttribute('href')?.includes('star-fill')
    );
  const sendKey = (star: HTMLElement, key: string) =>
    star.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  async function render(inputs: Record<string, unknown> = {}) {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RatingField] }).compileComponents();
    fixture = TestBed.createComponent(RatingField);
    element = fixture.nativeElement;
    await render({ label: 'Оцінка' });
  });

  it('F-05 AC-3: has fields.ratingMax stars in a named radio group, each named «N із 5»', () => {
    expect(element.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('Оцінка');
    expect(findStars().map(star => star.getAttribute('aria-label'))).toEqual(
      Array.from({ length: MAX }, (_, index) => `${index + 1} із ${MAX}`)
    );
    expect(findStars().every(star => star.className.includes('size-control'))).toBe(true);
  });

  it('F-05 AC-3: nothing chosen shows empty stars and no «N/5»', () => {
    expect(readFilled()).toHaveLength(0);
    expect(findStars().every(star => star.getAttribute('aria-checked') === 'false')).toBe(true);
    expect(element.textContent).not.toContain(`/${MAX}`);
  });

  it('F-05 AC-3: choosing a star fills it and those before it and shows «N/5»', async () => {
    findStars()[3].click();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(4);
    expect(readFilled()).toHaveLength(4);
    expect(findStars()[3].getAttribute('aria-checked')).toBe('true');
    expect(element.textContent).toContain(`4/${MAX}`);
  });

  it('F-05 AC-3: the arrows move and choose, and the focus follows the chosen star', async () => {
    findStars()[0].focus();
    sendKey(findStars()[0], 'ArrowRight');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(1);
    sendKey(findStars()[0], 'ArrowRight');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(2);
    expect(document.activeElement).toBe(findStars()[1]);
    sendKey(findStars()[1], 'ArrowLeft');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(1);
  });

  it('F-05 AC-3: ArrowDown raises the rating and ArrowUp lowers it, and the focus follows', async () => {
    await render({ value: 2 });
    findStars()[1].focus();
    sendKey(findStars()[1], 'ArrowDown');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(3);
    expect(document.activeElement).toBe(findStars()[2]);
    sendKey(findStars()[2], 'ArrowUp');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(2);
    expect(document.activeElement).toBe(findStars()[1]);
  });

  it('F-05 AC-3: the arrows stop at the first and the last star, Home and End jump to them', async () => {
    await render({ value: MAX });
    sendKey(findStars()[MAX - 1], 'ArrowRight');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(MAX);
    sendKey(findStars()[MAX - 1], 'Home');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(1);
    sendKey(findStars()[0], 'End');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(MAX);
  });

  it('F-05 AC-3: one star is in the tab order — the chosen one, else the first', async () => {
    const readTabStops = () => findStars().map(star => star.tabIndex);
    expect(readTabStops()).toEqual([0, ...Array(MAX - 1).fill(-1)]);
    await render({ value: 3 });
    expect(readTabStops()).toEqual([-1, -1, 0, ...Array(MAX - 3).fill(-1)]);
  });

  it('F-05 AC-1: shows the screen’s hint under the stars, in a line kept for it', async () => {
    await render({ value: 2, hint: 'Шкода, що відпочинок не вдався.' });
    expect(element.querySelector('p.min-h-5')?.textContent?.trim()).toBe(
      'Шкода, що відпочинок не вдався.'
    );
  });

  it('F-27 AC-3: a touched field with an error says it in the hint line, announced as an alert, and marks the group invalid', async () => {
    await render({
      touched: true,
      hint: 'Підказка',
      errors: [{ kind: 'refused', message: 'Оцінка: від 1 до 5 зірок' }],
    });
    const line = element.querySelector('p.min-h-5');
    expect(line?.textContent?.trim()).toBe('Оцінка: від 1 до 5 зірок');
    expect(line?.getAttribute('role')).toBe('alert');
    expect(element.querySelector('[role="radiogroup"]')?.getAttribute('aria-invalid')).toBe('true');
  });
});
