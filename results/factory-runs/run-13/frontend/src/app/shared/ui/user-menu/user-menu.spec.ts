import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { USER_MENU_CONFIG } from './user-menu.config';
import { UserMenu } from './user-menu';

/** A pointer event of the given kind: the test browser has no PointerEvent, the menu reads `pointerType`. */
function buildPointerEvent(type: string, pointerType: string): Event {
  return Object.assign(new Event(type), { pointerType });
}

describe('UserMenu', () => {
  let fixture: ComponentFixture<UserMenu>;
  let trigger: HTMLButtonElement;

  const readPanel = (): HTMLElement | null => document.body.querySelector('ht-user-menu-panel');

  /** The popover closes after its leave animation: wait for the stable app and the panel to be gone. */
  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [UserMenu],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(UserMenu);
    fixture.componentRef.setInput('fullName', 'Марія Коваль');
    fixture.componentRef.setInput('role', 'Клієнт');
    fixture.componentRef.setInput('email', 'maria@hotel.ua');
    await fixture.whenStable();
    trigger = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('F-07 AC-1: the trigger is the template’s user icon — a named, closed button that has a menu, round, on the canvas', () => {
    expect(trigger.getAttribute('aria-label')).toBe(MENU_TEXT.profileMenu);
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    for (const name of ['size-control', 'rounded-badge', 'border', 'bg-canvas', 'on-canvas'])
      expect(trigger.classList.contains(name)).toBe(true);
    expect(trigger.querySelector('use')?.getAttribute('href')).toBe('/brand/icons/user.svg#icon');
    expect(readPanel()).toBeNull();
  });

  it('F-07 AC-2: a click opens the panel with the name, role and e-mail, and a second click closes it', async () => {
    trigger.click();
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(readPanel()?.textContent).toContain('Марія Коваль (Клієнт)');
    expect(readPanel()?.textContent).toContain('maria@hotel.ua');

    trigger.click();
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('F-07 AC-2: a mouse over the icon opens the panel, and a click that follows keeps it open', async () => {
    trigger.dispatchEvent(buildPointerEvent('pointerenter', 'mouse'));
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    trigger.click();
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(readPanel()).not.toBeNull();

    // After that click it is a menu opened by a click: the next click closes it.
    trigger.click();
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('F-07 AC-2: a finger over the icon does not open it by hover — only its tap does', async () => {
    trigger.dispatchEvent(buildPointerEvent('pointerenter', 'touch'));
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    trigger.click();
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('F-07 AC-2: the panel closes when the pointer leaves the icon, unless it comes to the panel in time', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      trigger.dispatchEvent(buildPointerEvent('pointerenter', 'mouse'));
      await vi.advanceTimersByTimeAsync(0);
      await fixture.whenStable();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');

      // The pointer goes to the panel: the close that its leaving the icon started is cancelled.
      trigger.dispatchEvent(buildPointerEvent('pointerleave', 'mouse'));
      (readPanel() as HTMLElement).dispatchEvent(buildPointerEvent('pointerenter', 'mouse'));
      await vi.advanceTimersByTimeAsync(USER_MENU_CONFIG.leaveDelayMs + 1);
      await fixture.whenStable();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');

      // It leaves the panel for good.
      (readPanel() as HTMLElement).dispatchEvent(buildPointerEvent('pointerleave', 'mouse'));
      await vi.advanceTimersByTimeAsync(USER_MENU_CONFIG.leaveDelayMs + 1);
    } finally {
      vi.useRealTimers();
    }
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('F-07 AC-2: a click outside closes it', async () => {
    trigger.click();
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    document.body.click();
    await waitUntilSettled();

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('F-07 AC-2: Escape closes it and the focus returns to the icon', async () => {
    trigger.click();
    await waitUntilSettled();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
    await waitUntilSettled();

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('F-07 AC-2: a tap keeps the panel open — the finger’s pointerleave, which comes before its click, closes nothing', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      trigger.dispatchEvent(buildPointerEvent('pointerenter', 'touch'));
      trigger.dispatchEvent(buildPointerEvent('pointerleave', 'touch'));
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      await vi.advanceTimersByTimeAsync(0);
      await fixture.whenStable();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');

      await vi.advanceTimersByTimeAsync(USER_MENU_CONFIG.leaveDelayMs * 2);
      await fixture.whenStable();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      expect(readPanel()).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('F-07 AC-2: opened with the keyboard (a click with no pointer), the focus goes to the first item and the panel stays open while it is inside', async () => {
    trigger.focus();
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
    await waitUntilSettled();

    const items = [...(readPanel()?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    expect(items.map(item => item.textContent?.trim())).toEqual([
      MENU_TEXT.profile,
      MENU_TEXT.signOut,
    ]);
    expect(document.activeElement).toBe(items[0]);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    // Tab from the first item to the second, and a focus that goes from the icon into the panel: nothing closes it.
    items[1].focus();
    trigger.dispatchEvent(new FocusEvent('focusout', { relatedTarget: items[0] }));
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    // The focus leaves for another place on the page: the panel closes.
    items[1].dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body })
    );
    await waitUntilSettled();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('F-07 AC-2: a click of a mouse (a pointer) does not move the focus out of the icon', async () => {
    trigger.focus();
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await waitUntilSettled();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(trigger);
  });

  it('F-07 AC-2: sign-out in the panel closes it and is passed on', async () => {
    let signedOut = 0;
    fixture.componentInstance.signOutRequested.subscribe(() => signedOut++);
    trigger.click();
    await waitUntilSettled();

    readPanel()?.querySelector<HTMLButtonElement>('button')?.click();
    await waitUntilSettled();

    expect(signedOut).toBe(1);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
});
