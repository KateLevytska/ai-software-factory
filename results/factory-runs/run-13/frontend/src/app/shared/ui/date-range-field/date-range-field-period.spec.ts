import { describe, it, expect, beforeEach } from 'vitest';
import { Component, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { providePrimeNG } from 'primeng/config';
import { StayRange } from '../../models/stay-range.model';
import { buildCalendarTranslation } from '../../utils/build-calendar-translation.util';
import { DateRangeField } from './date-range-field';

@Component({
  imports: [DateRangeField],
  template: `<ht-date-range-field [(value)]="period" label="Період звіту" [period]="true" />`,
})
class Host {
  readonly period = signal<StayRange | null>({ checkIn: '2026-11-03', checkOut: '2026-11-06' });
}

describe('DateRangeField as a report period', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;
  const findDay = (day: number) =>
    Array.from(element.querySelectorAll<HTMLElement>('span[data-date]')).find(
      candidate => candidate.textContent?.trim() === String(day)
    );
  const findButton = (label: string) =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')).find(
      candidate => candidate.textContent?.trim() === label
    );
  const waitForView = async () => {
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const pickDays = async (...days: number[]) => {
    for (const day of days) {
      findDay(day)?.click();
      await waitForView();
    }
  };
  const readSummary = () => element.querySelector('[role="dialog"] p')?.textContent?.trim();
  const startOver = async () => {
    element.querySelector('input')?.click();
    await waitForView();
    findButton('Очистити')?.click();
    await waitForView();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        providePrimeNG({ translation: buildCalendarTranslation(PRODUCT_CONFIG.identity.locale) }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await waitForView();
  });

  it('F-37 AC-1: chooses a period longer than the longest stay and says it without nights @BKG-RPT-001', async () => {
    await startOver();
    await pickDays(1);
    element.querySelector<HTMLButtonElement>('[aria-label="Наступний місяць"]')?.click();
    await waitForView();
    const longest = PRODUCT_CONFIG.domain.stay.maxNights;
    expect(longest).toBeLessThan(40);
    await pickDays(28);
    expect(readSummary()).not.toContain('ноч');
    expect(readSummary()).toContain('1 лист. – 28 груд.');
    expect(findButton('Застосувати')?.disabled).toBe(false);
    findButton('Застосувати')?.click();
    await waitForView();
    expect(fixture.componentInstance.period()).toEqual({
      checkIn: '2026-11-01',
      checkOut: '2026-12-28',
    });
  });

  it('F-37 AC-1: chooses one day, from = to, by pressing it twice @BKG-RPT-001', async () => {
    await startOver();
    await pickDays(10, 10);
    expect(findButton('Застосувати')?.disabled).toBe(false);
    findButton('Застосувати')?.click();
    await waitForView();
    expect(fixture.componentInstance.period()).toEqual({
      checkIn: '2026-11-10',
      checkOut: '2026-11-10',
    });
  });
});
