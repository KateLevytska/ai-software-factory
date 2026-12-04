import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { Role } from '@shared/api/generated/api-models';
import { LAYOUT_TEXT } from '../layout.constants';
import { AppHeader } from './app-header';

const USER = {
  firstName: 'Olena',
  lastName: 'Koval',
  email: 'olena@hotel.ua',
  role: 'CUSTOMER',
  roleLabel: 'Клієнт',
};

@Component({ template: '' })
class Blank {}

describe('AppHeader', () => {
  let fixture: ComponentFixture<AppHeader>;
  let element: HTMLElement;

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [AppHeader],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        provideRouter([
          { path: '', component: Blank },
          { path: 'admin/staff', component: Blank },
          { path: 'reception', component: Blank },
          { path: 'hotels', component: Blank },
        ]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppHeader);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('F-07 AC-1: is the design system’s header with the menu of the role and the current page marked', async () => {
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    const header = element.querySelector('ht-header header') as HTMLElement;
    expect(header.classList.contains('sticky')).toBe(true);
    expect(header.classList.contains('on-header')).toBe(true);
    const links = [...header.querySelectorAll('nav ht-nav-link a')];
    expect(links.map(link => link.textContent?.trim())).toEqual([
      LAYOUT_TEXT.home,
      LAYOUT_TEXT.hotels,
    ]);
    expect(links[0].getAttribute('aria-current')).toBe('page');
    expect(links[1].getAttribute('aria-current')).toBeNull();
  });

  const MENUS: Record<Role, string[]> = {
    [Role.Customer]: [LAYOUT_TEXT.home, LAYOUT_TEXT.hotels],
    [Role.Receptionist]: [LAYOUT_TEXT.home, LAYOUT_TEXT.hotels, LAYOUT_TEXT.bookings],
    [Role.Admin]: [
      LAYOUT_TEXT.home,
      LAYOUT_TEXT.hotels,
      LAYOUT_TEXT.adminHotels,
      LAYOUT_TEXT.adminStaff,
      LAYOUT_TEXT.adminReports,
    ],
  };

  it.each(Object.values(Role))(
    'F-15 AC-1: gives the %s the menu of their role and no more @BKG-AUTH-001',
    async role => {
      fixture.componentRef.setInput('user', { ...USER, role });
      await fixture.whenStable();

      const labels = [...element.querySelectorAll('header nav ht-nav-link a')].map(link =>
        link.textContent?.trim()
      );
      expect(labels).toEqual(MENUS[role]);
    }
  );

  it('F-15 AC-1: marks the item of the open page for an admin and leaves the bookings out of their menu @BKG-AUTH-001', async () => {
    fixture.componentRef.setInput('user', { ...USER, role: Role.Admin });
    await TestBed.inject(Router).navigateByUrl('/admin/staff');
    await fixture.whenStable();

    const current = element.querySelectorAll('header nav ht-nav-link a[aria-current="page"]');
    expect([...current].map(link => link.textContent?.trim())).toEqual([LAYOUT_TEXT.adminStaff]);
    expect(element.querySelector('header nav a[href="/reception"]')).toBeNull();
  });

  it('F-15 AC-1: marks the front desk’s bookings for a receptionist on /reception @BKG-AUTH-001', async () => {
    fixture.componentRef.setInput('user', { ...USER, role: Role.Receptionist });
    await TestBed.inject(Router).navigateByUrl('/reception');
    await fixture.whenStable();

    const current = element.querySelectorAll('header nav ht-nav-link a[aria-current="page"]');
    expect([...current].map(link => link.textContent?.trim())).toEqual([LAYOUT_TEXT.bookings]);
  });

  it('F-07 AC-1: shows a visitor «Увійти» as a link to the sign-in page that hides below the menu width, and no user menu', () => {
    const signIn = element.querySelector('header ht-link-button a') as HTMLAnchorElement;
    expect(signIn.textContent?.trim()).toBe(MENU_TEXT.signIn);
    expect(signIn.getAttribute('href')).toBe('/login');
    expect(
      element.querySelector('header ht-link-button')?.classList.contains('max-nav:hidden')
    ).toBe(true);
    expect(element.querySelector('ht-user-menu')).toBeNull();
  });

  it('F-07 AC-1: shows a signed-in user the user menu instead of «Увійти»', async () => {
    fixture.componentRef.setInput('user', USER);
    await fixture.whenStable();

    expect(element.querySelector('header ht-link-button')).toBeNull();
    expect(
      element.querySelector(`header ht-user-menu button[aria-label="${MENU_TEXT.profileMenu}"]`)
    ).not.toBeNull();
  });

  it('F-19 AC-2: keeps «Готелі» the current page, in the menu and in the opened mobile menu, while the address carries a search', async () => {
    await TestBed.inject(Router).navigateByUrl('/hotels?city=Lviv&guests=2');
    await fixture.whenStable();
    const current = element.querySelector('header nav ht-nav-link a[aria-current="page"]');
    expect(current?.textContent?.trim()).toBe(LAYOUT_TEXT.hotels);

    element.querySelector<HTMLButtonElement>(`button[aria-label="${MENU_TEXT.menu}"]`)?.click();
    await waitUntilSettled();
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const marked = dialog.querySelector('[data-pc-section="content"] a[aria-current="page"]');
    expect(marked?.textContent?.trim()).toBe(LAYOUT_TEXT.hotels);
  });

  it('F-07 AC-3: the menu button opens the menu with the links and, for a visitor, «Увійти» in its footer', async () => {
    element.querySelector<HTMLButtonElement>(`button[aria-label="${MENU_TEXT.menu}"]`)?.click();
    await waitUntilSettled();

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.querySelector('[data-pc-section="content"] a')?.textContent?.trim()).toBe(
      LAYOUT_TEXT.home
    );
    expect(dialog.querySelector('[data-pc-section="footer"] a')?.textContent?.trim()).toBe(
      MENU_TEXT.signIn
    );
  });

  it('F-07 AC-3: for a signed-in user the menu holds the user’s panel and sign-out closes it and signs out', async () => {
    let signedOut = 0;
    fixture.componentInstance.signedOut.subscribe(() => signedOut++);
    fixture.componentRef.setInput('user', USER);
    element.querySelector<HTMLButtonElement>(`button[aria-label="${MENU_TEXT.menu}"]`)?.click();
    await waitUntilSettled();

    const footer = document.body.querySelector('[data-pc-section="footer"]') as HTMLElement;
    expect(footer.textContent).toContain('Olena Koval (Клієнт)');
    footer.querySelector<HTMLButtonElement>('button')?.click();
    await waitUntilSettled();

    expect(signedOut).toBe(1);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it.each([[Role.Customer], [Role.Receptionist]])(
    'F-28 AC-5: gives a %s the bell, which reads the unread count @BKG-NTF-001',
    async role => {
      fixture.componentRef.setInput('user', { ...USER, role });
      await fixture.whenStable();

      expect(
        element.querySelector('header ht-header-notifications ht-notification-bell')
      ).not.toBeNull();
      TestBed.inject(HttpTestingController).expectOne('/notifications/unread');
    }
  );

  it('F-28 AC-5: gives an admin no bell and sends no request to /notifications @BKG-NTF-001', async () => {
    fixture.componentRef.setInput('user', { ...USER, role: Role.Admin });
    await waitUntilSettled();

    expect(element.querySelector('ht-notification-bell')).toBeNull();
    TestBed.inject(HttpTestingController).expectNone(request =>
      request.url.startsWith('/notifications')
    );
  });

  it('F-28 AC-5: gives a visitor no bell and sends no request to /notifications @BKG-NTF-001', async () => {
    await waitUntilSettled();

    expect(element.querySelector('ht-notification-bell')).toBeNull();
    TestBed.inject(HttpTestingController).expectNone(request =>
      request.url.startsWith('/notifications')
    );
  });
});
