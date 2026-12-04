import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { DateRangeField } from './date-range-field';
import { DateRangeTexts } from '../../models/date-range-texts.model';
import { StayRange } from '../../models/stay-range.model';

const TEXTS: DateRangeTexts = {
  checkIn: 'Заїзд',
  checkOut: 'Виїзд',
  empty: 'Оберіть дату',
  summary: (stay, nights) => `${stay.checkIn} – ${stay.checkOut} · ${nights} ночі`,
  pickBoth: 'Оберіть заїзд і виїзд',
  calendarLabel: 'Дати перебування',
  clear: 'Очистити',
  apply: 'Застосувати',
};

@Component({
  imports: [DateRangeField],
  template: `<ht-date-range-field [(value)]="stay" [texts]="texts" />`,
})
class Host {
  readonly stay = signal<StayRange | null>({ checkIn: '2026-12-12', checkOut: '2026-12-15' });
  readonly texts = TEXTS;
}

@Component({
  imports: [DateRangeField],
  template: `<ht-date-range-field [(value)]="stay" [texts]="texts" [labels]="labels" />`,
})
class HiddenLabelsHost {
  readonly stay = signal<StayRange | null>(null);
  readonly texts = TEXTS;
  readonly labels = FieldLabels.Hidden;
}

describe('DateRangeField', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;
  const findTriggers = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('[aria-haspopup="dialog"]'));
  const findPanel = () => element.querySelector('[role="dialog"]');
  const findDay = (day: number) =>
    Array.from(element.querySelectorAll<HTMLElement>('.p-datepicker-day')).find(
      candidate => candidate.textContent?.trim() === String(day)
    );
  const pickDays = async (...days: number[]) => {
    for (const day of days) {
      findDay(day)?.click();
      await fixture.whenStable();
    }
  };
  const findButton = (label: string) =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button[pButton]')).find(
      candidate => candidate.textContent?.trim() === label
    );

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host, HiddenLabelsHost] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('shows check-in and check-out day first', () => {
    const readTrigger = (trigger: HTMLButtonElement): string =>
      `${element.querySelector(`[id="${trigger.getAttribute('aria-labelledby')}"]`)?.textContent?.trim()} ${trigger.textContent?.trim()}`;
    expect(findTriggers().map(readTrigger)).toEqual(['Заїзд 12.12.2026', 'Виїзд 15.12.2026']);
  });

  it('names each empty trigger by its label when the labels are hidden (DEF-DS-04)', async () => {
    const hidden = TestBed.createComponent(HiddenLabelsHost);
    await hidden.whenStable();
    const triggers = Array.from(
      hidden.nativeElement.querySelectorAll('[aria-haspopup="dialog"]') as NodeListOf<HTMLElement>
    );
    expect(triggers.map(trigger => trigger.textContent?.trim())).toEqual([
      TEXTS.checkIn,
      TEXTS.checkOut,
    ]);
  });

  it('opens one calendar with the stay and its nights', async () => {
    findTriggers()[1]?.click();
    await fixture.whenStable();
    expect(findPanel()?.getAttribute('aria-label')).toBe('Дати перебування');
    expect(findPanel()?.textContent).toContain('2026-12-12 – 2026-12-15 · 3 ночі');
    expect(findTriggers()[0]?.getAttribute('aria-expanded')).toBe('true');
  });

  it("shows the product's number of months", async () => {
    findTriggers()[0]?.click();
    await fixture.whenStable();
    expect(element.querySelectorAll('.p-datepicker-day-view')).toHaveLength(
      PRODUCT_CONFIG.ui.calendarMonths
    );
  });

  it('caps a period at the longest stay, and not at all when no longest is given', async () => {
    const field = TestBed.createComponent(DateRangeField);
    field.componentRef.setInput('texts', TEXTS);
    field.componentRef.setInput('value', null);
    const component = field.componentInstance as unknown as {
      draft: { set: (days: Date[]) => void };
      lastOfferedDay: () => Date | null;
    };
    component.draft.set([new Date(2026, 11, 1)]);
    expect(component.lastOfferedDay()?.getDate()).toBe(
      new Date(2026, 11, 1 + PRODUCT_CONFIG.domain.stay.maxNights).getDate()
    );
    field.componentRef.setInput('longestNights', null);
    expect(component.lastOfferedDay()).toBeNull();
  });

  it('makes an earlier day the new check-in after a check-in', async () => {
    findTriggers()[0]?.click();
    await fixture.whenStable();
    await pickDays(20, 18, 21);
    expect(findPanel()?.textContent).toContain('2026-12-18 – 2026-12-21 · 3 ночі');
  });

  it('clears the choice when the check-in is pressed again', async () => {
    findTriggers()[0]?.click();
    await fixture.whenStable();
    await pickDays(20, 20);
    expect(findPanel()?.textContent).toContain('Оберіть заїзд і виїзд');
    expect(findButton('Застосувати')?.disabled).toBe(true);
  });

  it('clears the draft and applies it as no stay', async () => {
    findTriggers()[0]?.click();
    await fixture.whenStable();
    findButton('Очистити')?.click();
    await fixture.whenStable();
    expect(findPanel()?.textContent).toContain('Оберіть заїзд і виїзд');
    expect(findButton('Застосувати')?.disabled).toBe(true);
    expect(fixture.componentInstance.stay()).not.toBeNull();
  });

  it('closes on Esc and keeps the value', async () => {
    findTriggers()[0]?.click();
    await fixture.whenStable();
    element
      .querySelector('ht-date-range-field')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(findPanel()).toBeNull();
    expect(fixture.componentInstance.stay()?.checkOut).toBe('2026-12-15');
  });
});
