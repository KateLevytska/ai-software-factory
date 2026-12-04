import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { MenusGallery } from './menus-gallery';

describe('MenusGallery', () => {
  let fixture: ComponentFixture<MenusGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [MenusGallery],
      providers: [
        provideRouter([
          { path: AppRoute.DesignSystem, children: [] },
          { path: AppRoute.Home, children: [] },
        ]),
      ],
    }).compileComponents();
    // The gallery lies at its own route: the sample of the current page links there.
    await TestBed.inject(Router).navigateByUrl(`/${AppRoute.DesignSystem}`);
    fixture = TestBed.createComponent(MenusGallery);
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('F-07 AC-1: shows a section for each of the six components, headed by its tag', () => {
    expect([...element.querySelectorAll('h2')].map(heading => heading.textContent?.trim())).toEqual(
      [
        'ht-header',
        'ht-nav-link',
        'ht-link-button',
        'ht-user-menu',
        'ht-user-menu-panel',
        'ht-mobile-menu',
      ]
    );
  });

  it('F-07 AC-1: shows the header for a visitor with «Увійти» and for a signed-in user with the user icon', () => {
    const headers = [...element.querySelectorAll('ht-header')];
    expect(headers).toHaveLength(2);
    expect(headers[0].querySelector('ht-link-button')?.textContent?.trim()).toBe(MENU_TEXT.signIn);
    expect(headers[0].querySelector('ht-user-menu')).toBeNull();
    expect(headers[1].querySelector('ht-user-menu')).not.toBeNull();
    expect(headers[1].querySelector('ht-link-button')).toBeNull();
    // Each header's menu shows its current page too.
    for (const header of headers)
      expect(
        [...header.querySelectorAll('nav a')].map(link => link.getAttribute('aria-current'))
      ).toEqual(['page', null]);
  });

  it('F-07 AC-1: shows the current nav link and another one, and the three variants of the link button', () => {
    const links = [...element.querySelectorAll('ht-gallery-section:nth-of-type(2) ht-nav-link a')];
    expect(links).toHaveLength(2);
    // The current page's link is marked, and so has its bottom edge in the primary colour; the other is not.
    expect(links.map(link => link.getAttribute('aria-current'))).toEqual(['page', null]);
    const buttons = [
      ...element.querySelectorAll('ht-gallery-section:nth-of-type(3) ht-link-button a'),
    ];
    expect(buttons.map(button => button.classList.contains('border-danger'))).toEqual([
      false,
      false,
      true,
    ]);
    expect(buttons.map(button => button.classList.contains('bg-primary'))).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('F-07 AC-1: shows the user icon and both variants of the panel, framed and inline', () => {
    expect(element.querySelectorAll('ht-gallery-section ht-user-menu > button')).toHaveLength(2);
    const panels = [...element.querySelectorAll('ht-gallery-section ht-user-menu-panel')].filter(
      panel => panel.closest('ht-gallery-cell')
    );
    expect(panels.map(panel => panel.querySelector('[role]')?.getAttribute('role'))).toEqual([
      'menu',
      'group',
    ]);
  });

  it('F-07 AC-1: shows the mobile menu in both variants, drawn in the flow, each with its links and actions', () => {
    const menus = [...element.querySelectorAll('ht-mobile-menu')];
    expect(menus).toHaveLength(2);
    const roots = menus.map(menu => menu.querySelector('[role="dialog"]') as HTMLElement);
    expect(roots.map(root => root.classList.contains('w-full'))).toEqual([true, false]);
    expect(roots.map(root => root.classList.contains('w-1/2'))).toEqual([false, true]);
    // Drawn where it lies, not fixed over the page.
    expect(roots.map(root => root.style.position)).toEqual(['relative', 'relative']);
    for (const root of roots) {
      expect(root.querySelectorAll('[data-pc-section="content"] > a')).toHaveLength(2);
      expect(
        root.querySelector('[data-pc-section="content"] > a[aria-current="page"]')
      ).not.toBeNull();
      expect(root.querySelector('[data-pc-section="footer"] a')?.textContent?.trim()).toBe(
        MENU_TEXT.signIn
      );
    }
  });
});
