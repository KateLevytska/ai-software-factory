import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import {
  buildNotification,
  buildNotificationPage,
} from '@core/notifications/testing/build-notification';
import { NOTIFICATIONS_TEXT } from '@core/notifications/notifications.constants';
import { NotificationType, Role } from '@shared/api/generated/api-models';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { HeaderNotifications } from './header-notifications';

describe('HeaderNotifications', () => {
  let fixture: ComponentFixture<HeaderNotifications>;
  let http: HttpTestingController;
  let bell: HTMLButtonElement;

  const isList = (request: { url: string }): boolean => request.url === '/notifications';
  const readPanel = (): HTMLElement | null => document.body.querySelector('ht-notification-panel');
  const findButton = (name: string): HTMLButtonElement | undefined =>
    [...document.body.querySelectorAll('ht-notification-panel button')].find(button =>
      button.textContent?.includes(name)
    ) as HTMLButtonElement | undefined;

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  /** Opens the bell and answers the list with these pages. */
  async function openWith(page: ReturnType<typeof buildNotificationPage> | null): Promise<void> {
    bell.click();
    await waitUntilSettled();
    const req = http.expectOne(isList);
    if (page) req.flush(page);
    else req.flush(null, { status: 500, statusText: 'Server Error' });
    await waitUntilSettled();
  }

  async function create(role: Role): Promise<void> {
    TestBed.inject(SessionService).start(buildSession({}, role));
    fixture = TestBed.createComponent(HeaderNotifications);
    await fixture.whenStable();
    http.expectOne('/notifications/unread').flush({ count: 2, latestId: 'n-2' });
    await fixture.whenStable();
    bell = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    clearStoredSession();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'profile', children: [] }]),
        MessageService,
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  it('F-28 AC-1: the bell reads the unread count when it appears and shows it as a badge', async () => {
    await create(Role.Customer);
    expect(bell.textContent).toContain('Сповіщення, непрочитаних:');
    expect(bell.querySelector('ht-badge')?.textContent?.trim()).toBe('2');
  });

  it('F-28 AC-2: opening the bell loads the list, newest first, each row with its type, hotel, dates and time @BKG-NTF-001', async () => {
    await create(Role.Customer);
    bell.click();
    await waitUntilSettled();
    const req = http.expectOne(isList);
    expect(readPanel()?.querySelectorAll('ht-notification-item')).toHaveLength(
      3 /* skeleton rows while it loads */
    );
    req.flush(
      buildNotificationPage([
        buildNotification({ id: 'n-2', type: NotificationType.BookingCallRequested }),
        buildNotification({ id: 'n-1', read: true }),
      ])
    );
    await waitUntilSettled();

    const rows = [...(readPanel()?.querySelectorAll('ht-notification-item') ?? [])];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Просимо зателефонувати');
    expect(rows[0].textContent).toContain('Forest Lodge · 10 груд. – 13 груд.');
    expect(rows[1].textContent).toContain('Бронювання підтверджено');
    expect(rows[0].querySelector('.bg-primary')).not.toBeNull();
    expect(rows[1].querySelector('.bg-primary')).toBeNull();
    expect(findButton(NOTIFICATIONS_TEXT.more)).toBeUndefined();
  });

  it('F-28 AC-2: «Більше» shows while another page exists', async () => {
    await create(Role.Customer);
    await openWith(buildNotificationPage([buildNotification()], { total: 25 }));
    expect(findButton(NOTIFICATIONS_TEXT.more)).toBeDefined();
  });

  it('F-28 AC-2: a list with no notifications says so', async () => {
    await create(Role.Customer);
    await openWith(buildNotificationPage([]));
    expect(readPanel()?.textContent).toContain(NOTIFICATIONS_TEXT.emptyTitle);
    expect(readPanel()?.querySelectorAll('ht-notification-item')).toHaveLength(0);
  });

  it('F-28 AC-2: a failed read says it and «Повторити» reads again, showing the loading state', async () => {
    await create(Role.Customer);
    await openWith(null);
    expect(readPanel()?.textContent).toContain(NOTIFICATIONS_TEXT.errorTitle);

    findButton(NOTIFICATIONS_TEXT.retry)?.click();
    await waitUntilSettled();
    expect(readPanel()?.querySelectorAll('ht-notification-item')).toHaveLength(3);
    http.expectOne(isList).flush(buildNotificationPage([buildNotification()]));
    await waitUntilSettled();
    expect(readPanel()?.textContent).toContain('Бронювання підтверджено');
  });

  it("F-28 AC-3: pressing a customer's notification marks it read and opens its booking on /profile @BKG-AUTH-001", async () => {
    await create(Role.Customer);
    await openWith(buildNotificationPage([buildNotification({ id: 'n-5', bookingId: 'b-9' })]));
    const router = TestBed.inject(Router);

    const link = readPanel()?.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/profile?tab=upcoming&bookingId=b-9');
    link.click();
    await waitUntilSettled();

    const read = http.expectOne('/notifications/n-5/read');
    expect(read.request.method).toBe('POST');
    read.flush(buildNotification({ id: 'n-5', read: true }));
    await waitUntilSettled();
    expect(router.url).toBe('/profile?tab=upcoming&bookingId=b-9');
    expect(bell.querySelector('ht-badge')).toBeNull();
  });

  it('F-28 AC-3: «Прочитати» reads all, so no unread count is shown and the action is off @BKG-NTF-001', async () => {
    await create(Role.Receptionist);
    await openWith(buildNotificationPage([buildNotification({ id: 'n-2' }), buildNotification()]));
    const readAll = findButton(NOTIFICATIONS_TEXT.readAll);
    expect(readAll?.getAttribute('aria-label')).toBe(NOTIFICATIONS_TEXT.readAllName);
    expect(readAll?.disabled).toBe(false);

    readAll?.click();
    await waitUntilSettled();
    http
      .expectOne('/notifications/read-all')
      .flush(null, { status: 204, statusText: 'No Content' });
    await waitUntilSettled();

    expect(bell.querySelector('ht-badge')).toBeNull();
    expect(bell.textContent).toContain('Сповіщення, непрочитаних: 0');
    expect(findButton(NOTIFICATIONS_TEXT.readAll)?.disabled).toBe(true);
    expect(readPanel()?.querySelectorAll('.bg-primary')).toHaveLength(0);
  });
});
