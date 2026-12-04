import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Select } from 'primeng/select';
import { SelectOption } from '@shared/models/select-option.model';
import { makeWindowScrollable } from '@shared/testing/make-window-scrollable';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { SelectField } from './select-field';

const ROOMS: readonly SelectOption[] = [
  { value: 'single', label: 'Одномісний' },
  { value: 'double', label: 'Двомісний' },
  { value: 'suite', label: 'Люкс' },
];
const DESTINATIONS: readonly SelectOption[] = [
  { value: 'yaremche', label: 'Яремче', icon: 'map-marker', group: 'Міста' },
  { value: 'lviv', label: 'Львів', icon: 'map-marker', group: 'Міста' },
  { value: 'forest', label: 'Forest Lodge · Яремче', icon: 'building', group: 'Готелі' },
];

@Component({
  imports: [SelectField],
  template: `<ht-select-field
    [(value)]="chosen"
    label="Категорія"
    [options]="options()"
    [filter]="filter()"
    searchLabel="Пошук категорії"
    [hint]="hint()"
    [touched]="touched()"
    [errors]="errors()"
    [disabled]="disabled()"
    (touch)="touches.update(count => count + 1)"
  />`,
})
class Host {
  readonly chosen = signal<string | null>(null);
  readonly options = signal<readonly SelectOption[]>(ROOMS);
  readonly filter = signal(false);
  readonly hint = signal<string | undefined>(undefined);
  readonly touched = signal(false);
  readonly errors = signal<{ kind: string; message?: string }[]>([]);
  readonly disabled = signal(false);
  readonly touches = signal(0);
}

@Component({
  imports: [SelectField],
  template: `<ht-select-field
    label="Категорія"
    [options]="options"
    value="double"
    [startOpen]="true"
  />`,
})
class OpenAtStartHost {
  readonly options = ROOMS;
}

/** What the library hands its `onShow` handlers: the test browser plays no animation, so it is made up here. */
const libraryEvent = {} as Parameters<Select['onShow']['emit']>[0];

/** Where a browser carries the window to bring the chosen option of a list far down the page into view. */
const PAGE_JUMP_PX = 5646;

describe('SelectField', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  const findCombobox = () =>
    fixture.nativeElement.querySelector('[role="combobox"]') as HTMLElement;
  const findOptions = () =>
    Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'));
  const waitForView = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const open = async () => {
    findCombobox().click();
    await waitForView();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await waitForView();
  });

  it('F-04 AC-1: draws a combobox named by its label, showing the label while nothing is chosen', () => {
    const combobox = findCombobox();
    expect(combobox.getAttribute('aria-label')).toBe('Категорія');
    expect(combobox.textContent?.trim()).toBe('Категорія');
    expect(combobox.className).toContain('text-text-secondary');
    const frame = fixture.nativeElement.querySelector('p-select') as HTMLElement;
    expect(frame.className).toContain('h-control');
    expect(frame.querySelector('.size-control use')?.getAttribute('href')).toBe(
      '/brand/icons/chevron-down.svg#icon'
    );
  });

  it('F-04 AC-2: lists the options of the list when opened and takes the one pressed', async () => {
    await open();
    expect(findCombobox().getAttribute('aria-expanded')).toBe('true');
    expect(findOptions().map(option => option.textContent?.trim())).toEqual([
      'Одномісний',
      'Двомісний',
      'Люкс',
    ]);
    findOptions()[1]?.click();
    await waitForView();
    expect(host.chosen()).toBe('double');
    expect(findCombobox().textContent?.trim()).toBe('Двомісний');
    expect(findCombobox().className).not.toContain('text-text-secondary');
  });

  it('F-04 AC-2: shows the chosen option as selected when opened again', async () => {
    host.chosen.set('suite');
    await waitForView();
    await open();
    const selected = findOptions().filter(
      option => option.getAttribute('aria-selected') === 'true'
    );
    expect(selected.map(option => option.textContent?.trim())).toEqual(['Люкс']);
  });

  it('F-04 AC-2: operates by the keyboard: the arrows open it and move, Enter chooses', async () => {
    const combobox = findCombobox();
    expect(combobox.getAttribute('tabindex')).toBe('0');
    combobox.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true })
    );
    await waitForView();
    expect(combobox.getAttribute('aria-expanded')).toBe('true');
    combobox.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true })
    );
    combobox.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })
    );
    await waitForView();
    expect(host.chosen()).not.toBeNull();
    expect(ROOMS.map(option => option.value)).toContain(host.chosen());
  });

  it('F-04 AC-2: with a search narrows the options by the typed text and accepts only an option of the list', async () => {
    host.options.set(DESTINATIONS);
    host.filter.set(true);
    await waitForView();
    await open();
    const search = document.body.querySelector<HTMLInputElement>(
      'input[aria-label="Пошук категорії"]'
    );
    expect(search).not.toBeNull();
    const type = async (text: string) => {
      if (!search) return;
      search.value = text;
      search.dispatchEvent(new Event('input', { bubbles: true }));
      await waitForView();
    };
    await type('львів');
    expect(findOptions().map(option => option.textContent?.trim())).toEqual(['Львів']);
    await type('zzz');
    const [empty, ...rest] = findOptions();
    expect(rest).toHaveLength(0);
    expect(empty.textContent?.trim()).toBe('Нічого не знайдено');
    expect(empty.getAttribute('aria-disabled')).toBe('true');
    expect(empty.className).toContain('text-text-secondary');
    expect(empty.className).not.toContain('font-semibold');
    expect(host.chosen()).toBeNull();
  });

  it('F-04 AC-1: lists the options under their headings, each with its icon', async () => {
    host.options.set(DESTINATIONS);
    host.filter.set(true);
    await waitForView();
    await open();
    const headings = Array.from(document.body.querySelectorAll('li[role="presentation"]')).map(
      heading => heading.textContent?.trim()
    );
    expect(headings).toEqual(['Міста', 'Готелі']);
    expect(findOptions().every(option => option.querySelector('ht-icon svg use') !== null)).toBe(
      true
    );
  });

  it('F-04 AC-1: an error shows once touched, linked to the combobox, and the frame is invalid', async () => {
    host.errors.set([{ kind: 'required', message: 'Оберіть значення зі списку' }]);
    await waitForView();
    expect(fixture.nativeElement.querySelector('[aria-invalid="true"]')).toBeNull();
    host.touched.set(true);
    await waitForView();
    const frame = fixture.nativeElement.querySelector('div.group') as HTMLElement;
    const line = frame.querySelector('[role="alert"]') as HTMLElement;
    expect(frame.getAttribute('aria-invalid')).toBe('true');
    expect(line.textContent?.trim()).toBe('Оберіть значення зі списку');
    expect(findCombobox().getAttribute('aria-describedby')).toBe(line.id);
  });

  it('F-04 AC-1: tabbing out of the field touches it, so its required error can show', async () => {
    expect(host.touches()).toBe(0);
    findCombobox().dispatchEvent(new Event('blur'));
    await waitForView();
    expect(host.touches()).toBe(1);
  });

  it('F-04 AC-1: the list is as tall as the template’s class says: the library’s own 200px cap is not set', async () => {
    host.options.set(DESTINATIONS);
    host.filter.set(true);
    await waitForView();
    await open();
    const container = document.body.querySelector<HTMLElement>('[data-pc-section="listcontainer"]');
    expect(container?.style.maxHeight).toBe('');
    expect(container?.className).toContain('max-h-72');
    host.options.set(ROOMS);
    await waitForView();
    expect(
      document.body.querySelector<HTMLElement>('[data-pc-section="listcontainer"]')?.className
    ).toContain('max-h-56');
  });

  it('F-04 AC-1: a disabled field does not open', async () => {
    host.disabled.set(true);
    await waitForView();
    expect(fixture.nativeElement.querySelector('div.group').getAttribute('aria-disabled')).toBe(
      'true'
    );
    await open();
    expect(findOptions()).toHaveLength(0);
  });

  it('F-07 AC-3: a list drawn open at load, with an option chosen, does not carry the page to that option — the library scrolls it into view, the window included, and the window is put back', async () => {
    fixture.destroy();
    const browser = makeWindowScrollable(PAGE_JUMP_PX);
    try {
      const openFixture = TestBed.createComponent(OpenAtStartHost);
      await openFixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));
      await openFixture.whenStable();
      const chosen = document.body.querySelector('li[data-p-selected="true"]') as HTMLElement;
      expect(chosen.textContent?.trim()).toBe('Двомісний');

      // As the list enters, the library brings the chosen option into view — a browser scrolls the
      // window to it — and then says the list has shown. (The test browser plays no animation, so
      // the two steps are played here, in the library's order.)
      chosen.scrollIntoView({ block: 'nearest' });
      expect(browser.readScrollTop()).toBe(PAGE_JUMP_PX);
      const library = openFixture.debugElement.query(By.directive(Select))
        .componentInstance as Select;
      library.onShow.emit(libraryEvent);

      expect(browser.readScrollTop()).toBe(0);
      expect(browser.scrollCalls).toEqual([{ left: 0, top: 0, behavior: 'instant' }]);
    } finally {
      browser.stop();
    }
  });

  it('F-07 AC-3: a list that is not drawn open at load leaves the window alone when it shows', () => {
    const browser = makeWindowScrollable(PAGE_JUMP_PX);
    try {
      const library = fixture.debugElement.query(By.directive(Select)).componentInstance as Select;
      library.onShow.emit(libraryEvent);

      expect(browser.scrollCalls).toHaveLength(0);
    } finally {
      browser.stop();
    }
  });
});
