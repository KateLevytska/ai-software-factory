import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { MobileMenuVariant } from '@shared/models/mobile-menu-variant.enum';
import { makeWindowScrollable } from '@shared/testing/make-window-scrollable';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { MOBILE_MENU_PARTS } from './mobile-menu.constants';
import { MobileMenu } from './mobile-menu';

@Component({
  imports: [MobileMenu],
  template: `<button id="opener" type="button">Меню</button>
    <ht-mobile-menu [(open)]="open" [variant]="variant()">
      <a href="/" aria-current="page">Головна</a>
      <a href="/hotels">Готелі</a>
      <button slot="actions" type="button">Увійти</button>
    </ht-mobile-menu>`,
})
class Host {
  readonly open = signal(true);
  readonly variant = signal<MobileMenuVariant | null>(MobileMenuVariant.Default);
}

@Component({
  imports: [MobileMenu],
  template: `<ht-mobile-menu [open]="true" [inFlow]="true"
    ><a href="/">Головна</a></ht-mobile-menu
  >`,
})
class InFlowHost {}

/** A page as /design-system is: the header's menu button on top, a long way of content, and a sample of the menu lower down. */
@Component({
  imports: [MobileMenu],
  template: `<button id="opener" type="button">Меню</button>
    <ht-mobile-menu [(open)]="open"
      ><a href="/">Головна</a><button slot="actions" type="button">Увійти</button></ht-mobile-menu
    >
    <div class="h-screen"></div>
    <ht-mobile-menu [open]="true" [inFlow]="true"
      ><a href="/">Головна</a><button slot="actions" type="button">Увійти</button></ht-mobile-menu
    >`,
})
class PageWithSampleHost {
  readonly open = signal(false);
}

/** Where a browser carries the window to bring a focused element of the sample into view. */
const PAGE_JUMP_PX = 5646;

describe('MobileMenu', () => {
  let fixture: ComponentFixture<Host>;

  const readRoot = (): HTMLElement => document.body.querySelector('[role="dialog"]') as HTMLElement;
  const findPart = (name: string): HTMLElement =>
    readRoot().querySelector(`[data-pc-section="${name}"]`) as HTMLElement;

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await waitUntilSettled();
  });

  afterEach(() => {
    fixture.destroy();
    // The test browser plays no animation, so a closed menu's mask and panel stay in the page.
    document.body
      .querySelectorAll('.p-drawer-mask, [role="dialog"]')
      .forEach(node => node.remove());
  });

  it('F-07 AC-1: is a named modal dialog of a header with the logo and a close button, the links in a named navigation and the actions in the footer', () => {
    const root = readRoot();
    expect(root.getAttribute('aria-modal')).toBe('true');
    expect(root.getAttribute('aria-label')).toBe(MENU_TEXT.menu);
    expect(findPart('header').querySelector('img')?.getAttribute('alt')).not.toBe('');
    expect(
      findPart('header').querySelector(`button[aria-label="${MENU_TEXT.close}"]`)
    ).not.toBeNull();
    // Only the template’s close button: the library’s own is taken off.
    expect(findPart('header').querySelectorAll('button')).toHaveLength(1);

    const content = findPart('content');
    expect(content.getAttribute('role')).toBe('navigation');
    expect(content.getAttribute('aria-label')).toBe(MENU_TEXT.mainNav);
    // The links are direct children: the template styles them with `[&>a]`.
    expect([...content.children].map(link => link.textContent?.trim())).toEqual([
      'Головна',
      'Готелі',
    ]);
    expect(findPart('footer').textContent?.trim()).toBe('Увійти');
  });

  it('F-07 AC-1: the default variant fills the width, the drawer variant is a half-width panel on the right — each with its own classes', async () => {
    for (const variant of [MobileMenuVariant.Default, MobileMenuVariant.Drawer]) {
      fixture.componentInstance.variant.set(variant);
      await waitUntilSettled();
      const parts = MOBILE_MENU_PARTS[variant];
      expect(readRoot().classList.contains('bg-canvas')).toBe(true);
      for (const name of parts.root.split(' '))
        expect(readRoot().classList.contains(name)).toBe(true);
      for (const name of parts.content.split(' ').slice(0, 3))
        expect(findPart('content').classList.contains(name)).toBe(true);
    }
    expect(readRoot().classList.contains('w-1/2')).toBe(true);
    expect(readRoot().classList.contains('w-full')).toBe(false);
  });

  it('F-07 AC-3: closes on the close button', async () => {
    findPart('header').querySelector<HTMLButtonElement>('button')?.click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('F-07 AC-3: closes on Escape', async () => {
    // The library reads the key code (27), as browsers still send it.
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27 })
    );
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('F-07 AC-3: closes on the mask, which dims the page, and the focus is kept inside while it is open', async () => {
    const mask = document.body.querySelector<HTMLElement>('.p-drawer-mask');
    expect(mask).not.toBeNull();
    // The library's focus trap is on the panel: Tab stays inside it.
    expect(readRoot().hasAttribute('pfocustrap')).toBe(true);

    mask?.click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('F-07 AC-3: with no fixed variant the width decides — the whole screen up to ui.menu.fullScreenMaxPx, a half-width drawer above it', async () => {
    fixture.destroy();
    document.body
      .querySelectorAll('.p-drawer-mask, [role="dialog"]')
      .forEach(node => node.remove());
    const asked: string[] = [];
    for (const [matchesPhone, width] of [
      [true, 'w-full'],
      [false, 'w-1/2'],
    ] as const) {
      window.matchMedia = (query: string) => {
        asked.push(query);
        return {
          matches: matchesPhone,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        } as unknown as MediaQueryList;
      };
      fixture = TestBed.createComponent(Host);
      fixture.componentInstance.variant.set(null);
      await waitUntilSettled();

      expect(readRoot().classList.contains(width)).toBe(true);
      fixture.destroy();
      document.body
        .querySelectorAll('.p-drawer-mask, [role="dialog"]')
        .forEach(node => node.remove());
    }
    expect(asked[0]).toBe(`(max-width: ${PRODUCT_CONFIG.ui.menu.fullScreenMaxPx}px)`);
  });

  /** Closes the menu and opens it again from the menu button, as a person does: the focus starts on that button. */
  async function openAgainFromOpener(): Promise<HTMLButtonElement> {
    fixture.componentInstance.open.set(false);
    await waitUntilSettled();
    // The test browser plays no animation, so the closed menu is still in the page: take it away.
    removeLeftovers();
    const opener = document.getElementById('opener') as HTMLButtonElement;
    opener.focus();
    fixture.componentInstance.open.set(true);
    await waitUntilSettled();
    return opener;
  }

  function removeLeftovers(): void {
    document.body
      .querySelectorAll('.p-drawer-mask, [role="dialog"]')
      .forEach(node => node.remove());
  }

  it('F-07 AC-3: as the menu opens the focus goes into it, to the close button — not left on the page behind', async () => {
    const opener = await openAgainFromOpener();

    expect(document.activeElement).not.toBe(opener);
    expect(readRoot().contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(findPart('header').querySelector('button'));
  });

  it('F-07 AC-3: the library’s trap is armed around the controls, so Tab and Shift+Tab from the ends lead to the other end', async () => {
    await openAgainFromOpener();

    const root = readRoot();
    const first = root.firstElementChild as HTMLElement;
    const last = root.lastElementChild as HTMLElement;
    expect(first.getAttribute('data-pc-section')).toBe('firstfocusableelement');
    expect(last.getAttribute('data-pc-section')).toBe('lastfocusableelement');
    // Tab from the last control reaches the trap's end element: the focus then goes to the first control.
    last.focus();
    expect(document.activeElement).toBe(findPart('header').querySelector('button'));
    // Shift+Tab from the first control reaches the trap's start element: the focus then goes to the last control.
    first.focus();
    expect(document.activeElement).toBe(findPart('footer').querySelector('button'));
  });

  it('F-07 AC-3: when it closes the focus goes back to the menu button that opened it', async () => {
    const opener = await openAgainFromOpener();

    findPart('header').querySelector<HTMLButtonElement>('button')?.click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('F-07 AC-3: opening the menu does not move the page when a second menu sample lies lower in it — the focus is looked for in the opened menu alone and given with preventScroll', async () => {
    fixture.destroy();
    removeLeftovers();
    const browser = makeWindowScrollable(PAGE_JUMP_PX);
    try {
      const pageFixture = TestBed.createComponent(PageWithSampleHost);
      await pageFixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));
      const element: HTMLElement = pageFixture.nativeElement;
      const sample = element.querySelector('[role="dialog"]') as HTMLElement;
      const opener = element.querySelector<HTMLButtonElement>('#opener') as HTMLButtonElement;
      opener.focus({ preventScroll: true });
      expect(sample).not.toBeNull();

      // The header's button opens the menu, as a click on it does.
      pageFixture.componentInstance.open.set(true);
      await pageFixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));
      await pageFixture.whenStable();

      const opened = [...document.body.querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        dialog => !element.contains(dialog)
      ) as HTMLElement;
      expect(opened).not.toBeUndefined();
      // The focus went into the opened menu — and never to the sample lower in the page.
      expect(opened.contains(document.activeElement)).toBe(true);
      expect(sample.contains(document.activeElement)).toBe(false);
      const afterOpening = browser.focused.slice(1);
      expect(afterOpening.length).toBeGreaterThan(0);
      for (const { element: target, options } of afterOpening) {
        expect(opened.contains(target)).toBe(true);
        expect(options?.preventScroll).toBe(true);
      }
      // So the browser had nothing to bring into view: the page stays where it was.
      expect(browser.scrolledIntoView).toHaveLength(0);
      expect(browser.readScrollTop()).toBe(0);
    } finally {
      browser.stop();
    }
  });

  it('F-07 AC-3: closing the menu does not move the page either — the focus goes back to the menu button without scrolling', async () => {
    fixture.destroy();
    removeLeftovers();
    const browser = makeWindowScrollable(PAGE_JUMP_PX);
    try {
      const pageFixture = TestBed.createComponent(PageWithSampleHost);
      await pageFixture.whenStable();
      const opener = (pageFixture.nativeElement as HTMLElement).querySelector(
        '#opener'
      ) as HTMLButtonElement;
      opener.focus({ preventScroll: true });
      pageFixture.componentInstance.open.set(true);
      await pageFixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));
      await pageFixture.whenStable();

      pageFixture.componentInstance.open.set(false);
      await pageFixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));

      expect(document.activeElement).toBe(opener);
      expect(browser.readScrollTop()).toBe(0);
    } finally {
      browser.stop();
    }
  });

  it('F-07 AC-3: a menu drawn in the flow (the gallery) neither takes the focus nor scrolls the page', async () => {
    fixture.destroy();
    removeLeftovers();
    const browser = makeWindowScrollable(PAGE_JUMP_PX);
    const target = document.createElement('button');
    document.body.append(target);
    target.focus({ preventScroll: true });
    const focusedBefore = browser.focused.length;
    try {
      const inFlowFixture = TestBed.createComponent(InFlowHost);
      await inFlowFixture.whenStable();
      await new Promise(resolve => setTimeout(resolve));

      expect(document.activeElement).toBe(target);
      expect(browser.focused).toHaveLength(focusedBefore);
      expect(browser.readScrollTop()).toBe(0);
      inFlowFixture.destroy();
    } finally {
      browser.stop();
      target.remove();
    }
  });
});
