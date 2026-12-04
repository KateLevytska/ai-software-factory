import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MultiSelect } from 'primeng/multiselect';
import { SelectOption } from '@shared/models/select-option.model';
import { makeWindowScrollable } from '@shared/testing/make-window-scrollable';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { MultiselectField } from './multiselect-field';

const AMENITIES: readonly SelectOption[] = [
  { value: 'wifi', label: 'Wi-Fi', icon: 'wifi' },
  { value: 'parking', label: 'Паркінг', icon: 'car' },
  { value: 'pool', label: 'Басейн', icon: 'amenity-pool' },
];

@Component({
  imports: [MultiselectField],
  template: `<ht-multiselect-field
    [(value)]="chosen"
    label="Зручності"
    [options]="options"
    [filter]="filter()"
    [touched]="touched()"
    [errors]="errors()"
    [disabled]="disabled()"
    (touch)="touches.update(count => count + 1)"
  />`,
})
class Host {
  readonly chosen = signal<string[]>([]);
  readonly options = AMENITIES;
  readonly touched = signal(false);
  readonly errors = signal<{ kind: string; message?: string }[]>([]);
  readonly disabled = signal(false);
  readonly filter = signal(false);
  readonly touches = signal(0);
}

@Component({
  imports: [MultiselectField],
  template: `<ht-multiselect-field
    label="Зручності"
    [options]="options"
    [value]="['pool']"
    [startOpen]="true"
  />`,
})
class OpenAtStartHost {
  readonly options = AMENITIES;
}

/** What the library hands its `onPanelShow` handlers: the test browser plays no animation, so it is made up here. */
const libraryEvent = {} as Parameters<MultiSelect['onPanelShow']['emit']>[0];

/** Where a browser carries the window to bring a chosen option of a list far down the page into view. */
const PAGE_JUMP_PX = 5646;

describe('MultiselectField', () => {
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
    (fixture.nativeElement.querySelector('p-multiselect') as HTMLElement).click();
    await waitForView();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await waitForView();
  });

  it('F-04 AC-1: shows its label while nothing is chosen, named by it', () => {
    expect(findCombobox().getAttribute('aria-label')).toBe('Зручності');
    const frame = fixture.nativeElement.querySelector('p-multiselect') as HTMLElement;
    expect(frame.className).toContain('h-control');
    expect(frame.textContent).toContain('Зручності');
  });

  it('F-04 AC-2: takes several options of the list, each press adding or removing one', async () => {
    await open();
    findOptions()[0]?.click();
    await waitForView();
    findOptions()[1]?.click();
    await waitForView();
    expect(host.chosen()).toEqual(['wifi', 'parking']);
    findOptions()[0]?.click();
    await waitForView();
    expect(host.chosen()).toEqual(['parking']);
  });

  it('F-04 AC-1: marks a chosen row with a check mark beside its icon and shows the chosen words', async () => {
    host.chosen.set(['wifi', 'parking']);
    await waitForView();
    expect(fixture.nativeElement.querySelector('p-multiselect')?.textContent).toContain(
      'Wi-Fi, Паркінг'
    );
    await open();
    const rows = findOptions();
    const marks = rows.map(row => row.querySelector('use[href$="check.svg#icon"]') !== null);
    expect(marks).toEqual([true, true, false]);
    expect(rows[2]?.querySelector('use[href$="amenity-pool.svg#icon"]')).not.toBeNull();
    expect(rows.map(row => row.getAttribute('aria-selected'))).toEqual(['true', 'true', 'false']);
  });

  it('F-04 AC-2: operates by the keyboard: the arrows open it, Enter chooses', async () => {
    const combobox = findCombobox();
    expect(combobox.getAttribute('tabindex')).toBe('0');
    combobox.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true })
    );
    await waitForView();
    expect(combobox.getAttribute('aria-expanded')).toBe('true');
    combobox.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })
    );
    await waitForView();
    expect(host.chosen()).toHaveLength(1);
  });

  it('F-04 AC-1: an error shows once touched, linked to the combobox, and the frame is invalid', async () => {
    host.errors.set([{ kind: 'required', message: 'Оберіть значення зі списку' }]);
    host.touched.set(true);
    await waitForView();
    const frame = fixture.nativeElement.querySelector('div.group') as HTMLElement;
    const line = frame.querySelector('[role="alert"]') as HTMLElement;
    expect(frame.getAttribute('aria-invalid')).toBe('true');
    expect(line.textContent?.trim()).toBe('Оберіть значення зі списку');
    expect(findCombobox().getAttribute('aria-describedby')).toBe(line.id);
    expect(findCombobox().getAttribute('aria-invalid')).toBe('true');
  });

  it('F-04 AC-1: tabbing out of the field touches it, so its required error can show', async () => {
    expect(host.touches()).toBe(0);
    findCombobox().dispatchEvent(new Event('blur'));
    await waitForView();
    expect(host.touches()).toBe(1);
  });

  it('F-04 AC-1: the list is not capped by the library’s inline 200px', async () => {
    await open();
    const container = document.body.querySelector<HTMLElement>('[data-pc-section="listcontainer"]');
    expect(container).not.toBeNull();
    expect(container?.style.maxHeight).toBe('');
  });

  it('F-04 AC-1: without a search the open panel is the template’s overlay with its options only: no header row, no divider', async () => {
    await open();
    expect(document.body.querySelector('[data-pc-section="header"]')).toBeNull();
    expect(findOptions()).toHaveLength(AMENITIES.length);
    host.filter.set(true);
    await waitForView();
    expect(document.body.querySelector('[data-pc-section="header"]')).not.toBeNull();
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

  it('F-07 AC-3: a list drawn open at load, with options chosen, does not carry the page to them — the window is put back after the library scrolls it', async () => {
    fixture.destroy();
    const browser = makeWindowScrollable(PAGE_JUMP_PX);
    try {
      const openFixture = TestBed.createComponent(OpenAtStartHost);
      await openFixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));
      await openFixture.whenStable();
      const chosen = document.body.querySelector(
        '[data-pc-section="option"][data-p-selected="true"]'
      ) as HTMLElement;
      expect(chosen.textContent?.trim()).toBe('Басейн');

      // The library brings the chosen option into view as the list enters — the window goes to it —
      // and then says the list has shown (played here in that order; the test browser has no animation).
      chosen.scrollIntoView({ block: 'nearest' });
      expect(browser.readScrollTop()).toBe(PAGE_JUMP_PX);
      const library = openFixture.debugElement.query(By.directive(MultiSelect))
        .componentInstance as MultiSelect;
      library.onPanelShow.emit(libraryEvent);

      expect(browser.readScrollTop()).toBe(0);
      expect(browser.scrollCalls).toEqual([{ left: 0, top: 0, behavior: 'instant' }]);
    } finally {
      browser.stop();
    }
  });
});
