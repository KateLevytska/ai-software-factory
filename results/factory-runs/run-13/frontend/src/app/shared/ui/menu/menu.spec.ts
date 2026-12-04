import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MenuAction } from '@shared/models/menu-action.model';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { MENU_PARTS } from './menu.constants';
import { Menu } from './menu';

const ACTIONS: readonly MenuAction[] = [
  { key: 'call', label: 'Попросити зателефонувати', icon: 'phone' },
  { key: 'reject', label: 'Відхилити з причиною', icon: 'ban', danger: true },
];

@Component({
  imports: [Menu],
  template: `<button id="trigger" type="button" (click)="menu().toggle($event)">Ще</button>
    <ht-menu
      [items]="items"
      [popup]="popup()"
      ariaLabel="Інші дії"
      (selected)="chosen.update(keys => [...keys, $event])"
      (shown)="open.set(true)"
      (hidden)="open.set(false)"
    />`,
})
class Host {
  readonly items = ACTIONS;
  readonly popup = signal(false);
  readonly chosen = signal<string[]>([]);
  readonly open = signal(false);
  readonly menu = viewChild.required(Menu);
}

describe('Menu', () => {
  let fixture: ComponentFixture<Host>;

  /** The popup's leave animation ends a tick later: wait for the stable app and that tick. */
  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  const readList = (): HTMLElement | null =>
    document.body.querySelector<HTMLElement>('ul[role="menu"]');
  const readRows = (): HTMLElement[] => [
    ...(readList()?.querySelectorAll<HTMLElement>('li') ?? []),
  ];
  const sendKey = (code: string): void => {
    readList()?.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('F-13 AC-1: draws the template’s menu — a framed list of rows, each an icon and its words, the destroying one in the danger colour', () => {
    const root = readList()?.parentElement as HTMLElement;
    for (const name of MENU_PARTS.root.split(' ')) expect(root.classList.contains(name)).toBe(true);
    expect(readList()?.getAttribute('aria-label')).toBe('Інші дії');
    const rows = readRows();
    expect(rows.map(row => row.textContent?.trim())).toEqual(ACTIONS.map(action => action.label));
    expect(rows.map(row => row.querySelector('use')?.getAttribute('href'))).toEqual([
      '/brand/icons/phone.svg#icon',
      '/brand/icons/ban.svg#icon',
    ]);
    const [call, reject] = rows.map(row => row.querySelector('div > span') as HTMLElement);
    expect(call.classList.contains('text-text')).toBe(true);
    expect(call.classList.contains('text-danger')).toBe(false);
    expect(reject.classList.contains('text-danger')).toBe(true);
    expect(reject.classList.contains('hover:bg-danger-soft')).toBe(true);
    expect(call.classList.contains('min-h-control')).toBe(true);
  });

  it('F-13 AC-1: choosing an action reports its key', () => {
    readRows()[1].querySelector<HTMLElement>('div')?.click();

    expect(fixture.componentInstance.chosen()).toEqual(['reject']);
  });

  it('F-13 AC-3: the keyboard works the menu — arrows move between the actions and Enter chooses the one it is on', () => {
    sendKey('ArrowDown');
    sendKey('ArrowDown');
    sendKey('ArrowUp');
    sendKey('Enter');

    expect(fixture.componentInstance.chosen()).toEqual(['call']);

    sendKey('End');
    sendKey('Space');

    expect(fixture.componentInstance.chosen()).toEqual(['call', 'reject']);
  });

  it('F-13 AC-3: as a popup it opens under its button, the focus goes into it, and Escape closes it and returns the focus to the button', async () => {
    fixture.componentInstance.popup.set(true);
    await fixture.whenStable();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector(
      '#trigger'
    ) as HTMLButtonElement;
    expect(readList()).toBeNull();

    trigger.click();
    await waitUntilSettled();

    const list = readList() as HTMLElement;
    expect(list.parentElement?.parentElement).toBe(document.body);
    expect(document.activeElement).toBe(list);
    expect(fixture.componentInstance.open()).toBe(true);

    sendKey('Escape');
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
    expect(readList()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('F-13 AC-3: a popup closes when an action is chosen', async () => {
    fixture.componentInstance.popup.set(true);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#trigger')?.click();
    await waitUntilSettled();

    readRows()[0].querySelector<HTMLElement>('div')?.click();
    await waitUntilSettled();

    expect(fixture.componentInstance.chosen()).toEqual(['call']);
    expect(readList()).toBeNull();
  });
});
