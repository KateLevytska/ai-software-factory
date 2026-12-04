import { describe, it, expect, beforeEach } from 'vitest';
import { Component, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { providePrimeNG } from 'primeng/config';
import { buildCalendarTranslation } from '../../utils/build-calendar-translation.util';
import { StayRange } from '../../models/stay-range.model';
import { countStayNights } from '../../utils/count-stay-nights.util';
import { DateRangeField } from './date-range-field';

@Component({
  imports: [DateRangeField],
  template: `<ht-date-range-field
    [(value)]="stay"
    label="Дати проживання"
    [minDate]="minDate()"
    [maxDate]="maxDate()"
    [inFlow]="inFlow()"
    [touched]="touched()"
    [errors]="errors()"
    (touch)="touches.update(count => count + 1)"
  />`,
})
class Host {
  readonly stay = signal<StayRange | null>({ checkIn: '2026-12-12', checkOut: '2026-12-15' });
  readonly minDate = signal<Date | null>(new Date(2026, 11, 5));
  readonly maxDate = signal<Date | null>(new Date(2026, 11, 28));
  readonly inFlow = signal(false);
  readonly touches = signal(0);
  readonly touched = signal(false);
  readonly errors = signal<{ kind: string; message?: string }[]>([]);
}

describe('DateRangeField', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let element: HTMLElement;
  const findInput = () => element.querySelector('input') as HTMLInputElement;
  const findPanel = () => element.querySelector('[role="dialog"]') as HTMLElement | null;
  const findDays = () => Array.from(element.querySelectorAll<HTMLElement>('span[data-date]'));
  const findDay = (day: number) =>
    findDays().find(candidate => candidate.textContent?.trim() === String(day));
  const findButton = (label: string) =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')).find(
      candidate => candidate.textContent?.trim() === label
    );
  const waitForView = async () => {
    // The calendar moves its focus in a timer after a day or a month is pressed.
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const open = async () => {
    findInput().click();
    await waitForView();
  };
  const pickDays = async (...days: number[]) => {
    for (const day of days) {
      findDay(day)?.click();
      await waitForView();
    }
  };
  const readSummary = () => findPanel()?.querySelector('p')?.textContent?.trim();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        providePrimeNG({ translation: buildCalendarTranslation(PRODUCT_CONFIG.identity.locale) }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    element = fixture.nativeElement;
    await waitForView();
  });

  it('F-04 AC-1: shows the chosen stay in one read-only field named by its label, with the calendar icon', () => {
    expect(findInput().value).toBe('12 груд. – 15 груд.');
    expect(findInput().readOnly).toBe(true);
    expect(findInput().getAttribute('aria-label')).toBe('Дати проживання');
    expect(element.querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/calendar.svg#icon'
    );
  });

  it('F-04 AC-1: shows its placeholder while no stay is chosen', async () => {
    host.stay.set(null);
    await waitForView();
    expect(findInput().value).toBe('');
    expect(findInput().placeholder).toBe('Заїзд — виїзд');
  });

  it('F-04 AC-3: opens one panel with the summary on a line of its own above Clear and Apply', async () => {
    await open();
    expect(findInput().getAttribute('aria-expanded')).toBe('true');
    expect(readSummary()).toBe('3 ночі · 12 груд. – 15 груд.');
    const panelChildren = Array.from(findPanel()?.children ?? []).map(child => child.tagName);
    expect(panelChildren).toEqual(['P-DATEPICKER', 'P', 'DIV']);
    expect(findButton('Очистити')).toBeDefined();
    expect(findButton('Застосувати')).toBeDefined();
  });

  it("F-04 AC-3: shows the product's number of months", async () => {
    await open();
    expect(element.querySelectorAll('table')).toHaveLength(PRODUCT_CONFIG.ui.calendarMonths);
  });

  it('F-04 AC-3: strikes through only the days that can never be chosen: before the first and past the last day', async () => {
    await open();
    const struck = findDays()
      .filter(day => day.getAttribute('aria-disabled') === 'true')
      .map(day => Number(day.textContent));
    expect(struck).toEqual([1, 2, 3, 4, 29, 30, 31]);
  });

  const sendKey = async (day: HTMLElement | undefined, key: string, keyCode: number) => {
    day?.dispatchEvent(
      new KeyboardEvent('keydown', { key, code: key, keyCode, which: keyCode, bubbles: true })
    );
    await waitForView();
  };

  /** The elements a browser's Tab key stops at, in document order. */
  const findTabStops = () =>
    Array.from(
      document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')
    ).filter(
      candidate =>
        candidate.tabIndex >= 0 && !candidate.hasAttribute('disabled') && !candidate.hidden
    );
  /** Tab as the browser does it: the keydown reaches the focused element's handlers first, then the focus moves to the next stop. */
  const sendTab = async () => {
    const current = document.activeElement as HTMLElement;
    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      code: 'Tab',
      keyCode: 9,
      which: 9,
      bubbles: true,
      cancelable: true,
    });
    current.dispatchEvent(event);
    if (!event.defaultPrevented) {
      // The next stop after the focused element in the document, whatever the focused one's own tabindex.
      findTabStops()
        .find(stop => current.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING)
        ?.focus();
    }
    await waitForView();
  };
  /** Enter as the browser does it: the keydown first, and a focused button is pressed. */
  const sendEnter = async () => {
    const current = document.activeElement as HTMLElement;
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
    });
    current.dispatchEvent(event);
    if (!event.defaultPrevented && current.tagName === 'BUTTON') current.click();
    await waitForView();
  };

  /** From the empty field to a day, by the Tab key alone (past the next month when asked); the day the Tab key reached. */
  const findDayReachedByTab = async (inNextMonth: boolean) => {
    host.stay.set(null);
    host.minDate.set(null);
    host.maxDate.set(null);
    await waitForView();
    findInput().focus();
    await sendEnter();
    expect(findPanel()).not.toBeNull();
    await sendTab();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Попередній місяць');
    await sendTab();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Наступний місяць');
    if (inNextMonth) {
      const month = findPanel()?.textContent;
      await sendEnter();
      expect(findPanel()?.textContent).not.toBe(month);
    }
    await sendTab();
    return document.activeElement as HTMLElement;
  };

  /** The flow of a person without a mouse: Tab to a day, Enter, the arrow, Enter, then Tab to Apply and Enter. */
  const chooseStayByKeyboard = async (inNextMonth: boolean) => {
    const reached = await findDayReachedByTab(inNextMonth);
    expect(reached.hasAttribute('data-date')).toBe(true);
    expect(reached.getAttribute('aria-label')).toMatch(/^\S+, \S+ \d{1,2}, \d{4}$/);
    const start = Number(reached.textContent);
    await sendEnter();
    await sendKey(document.activeElement as HTMLElement, 'ArrowRight', 39);
    expect(document.activeElement).toBe(findDay(start + 1));
    await sendEnter();
    expect(readSummary()).toMatch(new RegExp(`^1 \\S+ · ${start} \\S+ – ${start + 1} \\S+$`));
    await sendTab();
    expect(document.activeElement?.textContent?.trim()).toBe('Очистити');
    await sendTab();
    expect(document.activeElement?.textContent?.trim()).toBe('Застосувати');
    await sendEnter();
    expect(findPanel()).toBeNull();
    const stay = host.stay();
    expect(Number(stay?.checkIn.slice(-2))).toBe(start);
    expect(countStayNights(stay as StayRange)).toBe(1);
  };

  it('F-04 AC-2: a stay is chosen by the keyboard alone: open the field, Tab past the month buttons to a day, Enter, the arrow, Enter, Apply', async () => {
    await chooseStayByKeyboard(false);
  });

  it('F-04 AC-2: a stay is chosen by the keyboard alone in the next month: press the next month, Tab to a day, Enter, the arrow, Enter, Apply', async () => {
    await chooseStayByKeyboard(true);
  });

  it('F-04 AC-2: a day takes the keyboard: the chosen check-in is the one day in the tab order, the rest are reached by the arrows', async () => {
    await open();
    const tabbable = findDays().filter(day => day.getAttribute('tabindex') === '0');
    expect(tabbable.map(day => Number(day.textContent))).toEqual([12]);
    expect(findDays().filter(day => day.getAttribute('tabindex') === '-1')).toHaveLength(
      findDays().length - 1
    );
  });

  it('F-04 AC-2: with nothing chosen the Tab key enters at the first day that can be chosen, never a struck-through one', async () => {
    await open();
    findButton('Очистити')?.click();
    await waitForView();
    const tabbable = findDays().filter(day => day.getAttribute('tabindex') === '0');
    expect(tabbable.map(day => Number(day.textContent))).toEqual([5]);
    expect(tabbable[0]?.getAttribute('aria-disabled')).toBeNull();
  });

  it('F-04 AC-2: the Tab key walks the panel in this order: the month buttons, a day, then Clear (Apply waits for a stay)', async () => {
    await open();
    findButton('Очистити')?.click();
    await waitForView();
    const tabbable = Array.from(
      findPanel()?.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]') ?? []
    );
    expect(
      tabbable.map(item => item.getAttribute('aria-label') ?? item.textContent?.trim())
    ).toEqual([
      'Попередній місяць',
      'Наступний місяць',
      tabbable[2]?.getAttribute('aria-label'),
      'Очистити',
    ]);
    expect(tabbable[2]?.hasAttribute('data-date')).toBe(true);
    expect(tabbable[2]?.getAttribute('aria-label')).toMatch(/\d{1,2}, \d{4}$/);
  });

  it('F-04 AC-2: a stay is chosen with the keyboard alone: Enter on the day the Tab key reached, the arrow, Enter on the next', async () => {
    await open();
    findButton('Очистити')?.click();
    await waitForView();
    const entry = findDays().find(day => day.getAttribute('tabindex') === '0');
    entry?.focus();
    const start = Number(entry?.textContent);
    await sendKey(document.activeElement as HTMLElement, 'Enter', 13);
    await sendKey(document.activeElement as HTMLElement, 'ArrowRight', 39);
    expect(document.activeElement).toBe(findDay(start + 1));
    await sendKey(document.activeElement as HTMLElement, 'Enter', 13);
    expect(readSummary()).toMatch(new RegExp(`^1 \\S+ · ${start} \\S+ – ${start + 1} \\S+$`));
    const chosen = findDays()
      .filter(day => day.getAttribute('aria-selected') === 'true')
      .map(day => Number(day.textContent));
    expect(chosen).toEqual([start, start + 1]);
  });

  it('F-04 AC-2: the arrow keys move the focus from day to day', async () => {
    await open();
    findDay(12)?.focus();
    await sendKey(findDay(12), 'ArrowRight', 39);
    expect(document.activeElement).toBe(findDay(13));
    await sendKey(findDay(13), 'ArrowDown', 40);
    expect(document.activeElement).toBe(findDay(20));
    await sendKey(findDay(20), 'ArrowLeft', 37);
    expect(document.activeElement).toBe(findDay(19));
  });

  it('F-04 AC-2: Enter and Space choose a start and an end, so a stay is chosen without a mouse', async () => {
    await open();
    findButton('Очистити')?.click();
    await waitForView();
    await sendKey(findDay(8), 'Enter', 13);
    await sendKey(findDay(10), ' ', 32);
    expect(readSummary()).toBe('2 ночі · 8 груд. – 10 груд.');
    expect(findButton('Застосувати')?.disabled).toBe(false);
  });

  it('F-04 AC-1: the days are square, whatever the brand’s corners: no library circle on any day', async () => {
    await open();
    expect(findDays().length).toBeGreaterThan(0);
    expect(findDays().every(day => day.className.includes('rounded-none'))).toBe(true);
    expect(element.querySelector('td')?.className).toContain('p-0');
  });

  it('F-04 AC-3: draws the two ends selected and the days between in the range', async () => {
    await open();
    const selected = findDays().filter(day => day.getAttribute('aria-selected') === 'true');
    expect(selected.map(day => Number(day.textContent))).toEqual([12, 15]);
    const between = findDays().filter(day => day.hasAttribute('data-in-range'));
    expect(between.map(day => Number(day.textContent))).toEqual([13, 14]);
  });

  it('F-04 AC-3: after a check-in an earlier free day becomes the new check-in', async () => {
    await open();
    findButton('Очистити')?.click();
    await waitForView();
    await pickDays(20, 18, 21);
    expect(readSummary()).toBe('3 ночі · 18 груд. – 21 груд.');
  });

  it('F-04 AC-3: clears the choice when the chosen check-in is pressed again', async () => {
    await open();
    findButton('Очистити')?.click();
    await waitForView();
    await pickDays(20, 20);
    expect(readSummary()).toBe('Оберіть заїзд і виїзд');
    expect(findButton('Застосувати')?.disabled).toBe(true);
  });

  it('F-04 AC-3: a check-out past the longest stay starts the choice over from that day', async () => {
    host.minDate.set(null);
    host.maxDate.set(null);
    host.stay.set({ checkIn: '2026-11-03', checkOut: '2026-11-06' });
    await waitForView();
    await open();
    findButton('Очистити')?.click();
    await waitForView();
    await pickDays(1);
    element.querySelector<HTMLButtonElement>('[aria-label="Наступний місяць"]')?.click();
    await waitForView();
    await pickDays(5);
    expect(readSummary()).toBe('Оберіть заїзд і виїзд');
    expect(findButton('Застосувати')?.disabled).toBe(true);
    expect(findDay(5)?.getAttribute('aria-selected')).toBe('true');
  });

  it('F-04 AC-3: Apply takes the stay, closes the panel and shows it in the field', async () => {
    await open();
    findButton('Очистити')?.click();
    await waitForView();
    await pickDays(8, 10);
    findButton('Застосувати')?.click();
    await waitForView();
    expect(host.stay()).toEqual({ checkIn: '2026-12-08', checkOut: '2026-12-10' });
    expect(findPanel()).toBeNull();
    expect(findInput().value).toBe('8 груд. – 10 груд.');
  });

  it('F-04 AC-2: operates by the keyboard: Enter opens it, Esc closes it and keeps the value', async () => {
    findInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await waitForView();
    expect(findPanel()).not.toBeNull();
    element
      .querySelector('ht-date-range-field')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await waitForView();
    expect(findPanel()).toBeNull();
    expect(host.stay()?.checkOut).toBe('2026-12-15');
  });

  it('F-04 AC-1: closing the panel with Esc or a click outside touches the field, so its error can show; a click elsewhere with the panel shut does not', async () => {
    document.body.click();
    await waitForView();
    expect(host.touches()).toBe(0);
    await open();
    element
      .querySelector('ht-date-range-field')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await waitForView();
    expect(host.touches()).toBe(1);
    await open();
    document.body.click();
    await waitForView();
    expect(host.touches()).toBe(2);
  });

  it('F-04 AC-1: tabbing past the input touches the field, but moving the focus into the open panel does not', async () => {
    findInput().dispatchEvent(new Event('blur'));
    await waitForView();
    expect(host.touches()).toBe(1);
    await open();
    findInput().dispatchEvent(new Event('blur'));
    await waitForView();
    expect(host.touches()).toBe(1);
  });

  it('F-04 AC-1: the month and the year of the title only read: pressing them keeps the day table', async () => {
    await open();
    const titleButtons = Array.from(
      element.querySelectorAll<HTMLButtonElement>(
        '[data-pc-group-section="navigator"]:not(.p-datepicker-prev-button):not(.p-datepicker-next-button)'
      )
    );
    expect(titleButtons).toHaveLength(2);
    expect(titleButtons.every(button => button.disabled)).toBe(true);
    for (const button of titleButtons) {
      button.click();
      await waitForView();
      expect(element.querySelectorAll('table')).toHaveLength(PRODUCT_CONFIG.ui.calendarMonths);
      expect(findDays().length).toBeGreaterThan(0);
    }
  });

  it('F-04 AC-4: the panel is as wide as its field and lies over the page from lg; in a dialog it stays in the flow', async () => {
    await open();
    expect(findPanel()?.className).toContain('w-full');
    expect(findPanel()?.className).toContain('lg:absolute');
    expect(findPanel()?.className).toContain('lg:z-30');
    host.inFlow.set(true);
    await waitForView();
    expect(findPanel()?.className).not.toContain('absolute');
  });

  it('F-04 AC-1: an error shows once touched, linked to the field', async () => {
    host.errors.set([{ kind: 'order', message: 'Дата виїзду має бути пізніше за дату заїзду' }]);
    host.touched.set(true);
    await waitForView();
    const line = element.querySelector('[role="alert"]') as HTMLElement;
    expect(element.querySelector('div.group')?.getAttribute('aria-invalid')).toBe('true');
    expect(line.textContent?.trim()).toBe('Дата виїзду має бути пізніше за дату заїзду');
    expect(findInput().getAttribute('aria-describedby')).toBe(line.id);
  });
});
