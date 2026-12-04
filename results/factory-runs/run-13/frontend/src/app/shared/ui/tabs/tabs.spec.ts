import { Component, signal } from '@angular/core';
import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { TabItem } from '@shared/models/tab-item.model';
import { Tabs } from './tabs';

const BOOKING_TABS: readonly TabItem[] = [
  { id: 'upcoming', label: 'Майбутні' },
  { id: 'past', label: 'Минулі' },
  { id: 'cancelled', label: 'Скасовані' },
];

@Component({
  imports: [Tabs],
  template: `<ht-tabs [tabs]="tabs" [(value)]="chosen" label="Мої бронювання"
    ><p>{{ chosen() }} panel</p></ht-tabs
  >`,
})
class Host {
  protected readonly tabs = BOOKING_TABS;
  readonly chosen = signal('upcoming');
}

describe('Tabs', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const listTabButtons = (): HTMLButtonElement[] => [
    ...element.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
  ];
  const dispatchKey = (key: string): void => {
    element
      .querySelector('[role="tab"][aria-selected="true"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-09 AC-1: draws a named tab list with a tab for each item and the panel as content', () => {
    expect(element.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe(
      'Мої бронювання'
    );
    expect(listTabButtons().map(tab => tab.textContent?.trim())).toEqual([
      'Майбутні',
      'Минулі',
      'Скасовані',
    ]);
    expect(element.querySelector('[role="tabpanel"]')?.textContent?.trim()).toBe('upcoming panel');
  });

  it('F-09 AC-2: announces the chosen tab, keeps it alone in the tab order and names the panel by it', () => {
    expect(listTabButtons().map(tab => tab.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(listTabButtons().map(tab => tab.tabIndex)).toEqual([0, -1, -1]);
    const panel = element.querySelector('[role="tabpanel"]');
    expect(panel?.getAttribute('aria-labelledby')).toBe(listTabButtons()[0].id);
    expect(listTabButtons()[0].getAttribute('aria-controls')).toBe(panel?.id);
  });

  it('F-09 AC-2: chooses a tab by a click and shows its panel', async () => {
    listTabButtons()[1].click();
    await fixture.whenStable();
    expect(fixture.componentInstance.chosen()).toBe('past');
    expect(listTabButtons().map(tab => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(element.querySelector('[role="tabpanel"]')?.textContent?.trim()).toBe('past panel');
  });

  it('F-09 AC-2: moves the choice and the focus by the arrows, wrapping round, and by Home and End', async () => {
    dispatchKey('ArrowRight');
    await fixture.whenStable();
    expect(fixture.componentInstance.chosen()).toBe('past');
    expect(document.activeElement).toBe(listTabButtons()[1]);

    dispatchKey('End');
    await fixture.whenStable();
    expect(fixture.componentInstance.chosen()).toBe('cancelled');

    dispatchKey('ArrowRight');
    await fixture.whenStable();
    expect(fixture.componentInstance.chosen()).toBe('upcoming');

    dispatchKey('ArrowLeft');
    await fixture.whenStable();
    expect(fixture.componentInstance.chosen()).toBe('cancelled');

    dispatchKey('Home');
    await fixture.whenStable();
    expect(fixture.componentInstance.chosen()).toBe('upcoming');
  });

  it('F-09 AC-2: leaves other keys to the browser', async () => {
    const event = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
    element.querySelector('[role="tab"][aria-selected="true"]')?.dispatchEvent(event);
    await fixture.whenStable();
    expect(event.defaultPrevented).toBe(false);
    expect(fixture.componentInstance.chosen()).toBe('upcoming');
  });
});
