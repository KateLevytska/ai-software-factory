import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { Role } from '@shared/api/generated/api-models';
import { NotificationListStatus } from '../notification-list-status.enum';
import { NOTIFICATIONS_CONFIG } from '../notifications.config';
import { buildNotification, buildNotificationPage } from '../testing/build-notification';
import { NotificationsService } from './notifications-service';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let http: HttpTestingController;

  const setTabHidden = (hidden: boolean): void => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const flushUnread = (count: number, latestId: string | null = 'n-1'): void =>
    http.expectOne('/notifications/unread').flush({ count, latestId });

  beforeEach(() => {
    vi.useFakeTimers();
    clearStoredSession();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).start(buildSession({}, Role.Receptionist));
    service = TestBed.inject(NotificationsService);
  });

  afterEach(() => {
    service.stop();
    setTabHidden(false);
    http.verify();
    vi.useRealTimers();
  });

  it('F-28 AC-1: reads the unread count at once and every 15 seconds', () => {
    service.start();
    flushUnread(3);
    expect(service.unreadCount()).toBe(3);

    vi.advanceTimersByTime(NOTIFICATIONS_CONFIG.pollMs);
    flushUnread(4);
    expect(service.unreadCount()).toBe(4);
    expect(NOTIFICATIONS_CONFIG.pollMs).toBe(15_000);
  });

  it('F-28 AC-1: sends no read while the tab is hidden and reads again when it is shown', () => {
    service.start();
    flushUnread(1);
    setTabHidden(true);
    vi.advanceTimersByTime(NOTIFICATIONS_CONFIG.pollMs * 3);
    http.expectNone('/notifications/unread');

    setTabHidden(false);
    flushUnread(2);
    expect(service.unreadCount()).toBe(2);
  });

  it('F-28 AC-1: sends nothing before it is started and nothing after it is stopped @BKG-NTF-001', () => {
    vi.advanceTimersByTime(NOTIFICATIONS_CONFIG.pollMs * 2);
    http.expectNone('/notifications/unread');

    service.start();
    flushUnread(1);
    service.stop();
    vi.advanceTimersByTime(NOTIFICATIONS_CONFIG.pollMs * 2);
    http.expectNone('/notifications/unread');
    expect(service.unreadCount()).toBeNull();
  });

  it('F-28 AC-2: reads the newest page, in the API order, with «Більше» while more exist', () => {
    service.loadFirstPage();
    expect(service.listStatus()).toBe(NotificationListStatus.Loading);
    const req = http.expectOne(request => request.url === '/notifications');
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe(String(PRODUCT_CONFIG.domain.pages.notifications));
    req.flush(
      buildNotificationPage([buildNotification({ id: 'n-2' }), buildNotification({ id: 'n-1' })], {
        total: 3,
      })
    );

    expect(service.listStatus()).toBe(NotificationListStatus.Loaded);
    expect(service.items().map(item => item.id)).toEqual(['n-2', 'n-1']);
    expect(service.hasMore()).toBe(true);
  });

  it('F-28 AC-2: «Більше» adds the next page after the ones shown', () => {
    const size = PRODUCT_CONFIG.domain.pages.notifications;
    const first = Array.from({ length: size }, (_, index) =>
      buildNotification({ id: `n-${index}` })
    );
    service.loadFirstPage();
    http
      .expectOne(request => request.url === '/notifications')
      .flush(buildNotificationPage(first, { total: size + 1 }));
    service.loadNextPage();
    const req = http.expectOne(request => request.url === '/notifications');
    expect(req.request.params.get('page')).toBe('1');
    req.flush(buildNotificationPage([buildNotification({ id: 'last' })], { total: size + 1 }));

    expect(service.items()).toHaveLength(size + 1);
    expect(service.items().at(-1)?.id).toBe('last');
    expect(service.hasMore()).toBe(false);
  });

  it('F-28 AC-2: a failed read of the list is the failed state', () => {
    service.loadFirstPage();
    http
      .expectOne(request => request.url === '/notifications')
      .flush(null, { status: 500, statusText: 'Server Error' });
    expect(service.listStatus()).toBe(NotificationListStatus.Failed);
  });

  it('F-28 AC-3: reading one notification marks it read and lowers the count @BKG-NTF-001', () => {
    service.loadFirstPage();
    http
      .expectOne(request => request.url === '/notifications')
      .flush(buildNotificationPage([buildNotification({ id: 'n-1' })]));
    expect(service.unreadCount()).toBe(1);

    service.markRead('n-1').subscribe();
    const req = http.expectOne('/notifications/n-1/read');
    expect(req.request.method).toBe('POST');
    req.flush(buildNotification({ id: 'n-1', read: true }));

    expect(service.items()[0].unread).toBe(false);
    expect(service.unreadCount()).toBe(0);
  });

  it('F-28 AC-3: reading all leaves no unread count and no unread row @BKG-NTF-001', () => {
    service.loadFirstPage();
    http
      .expectOne(request => request.url === '/notifications')
      .flush(buildNotificationPage([buildNotification({ id: 'n-2' }), buildNotification()]));

    service.markAllRead().subscribe();
    const req = http.expectOne('/notifications/read-all');
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.unreadCount()).toBe(0);
    expect(service.items().every(item => !item.unread)).toBe(true);
  });

  it('F-28 AC-4: a newer notification is an arrival; the first read and an unchanged one are not', () => {
    service.start();
    flushUnread(1, 'n-1');
    expect(service.arrivals()).toBe(0);

    vi.advanceTimersByTime(NOTIFICATIONS_CONFIG.pollMs);
    flushUnread(1, 'n-1');
    expect(service.arrivals()).toBe(0);

    vi.advanceTimersByTime(NOTIFICATIONS_CONFIG.pollMs);
    flushUnread(2, 'n-2');
    expect(service.arrivals()).toBe(1);
  });

  it('F-28 AC-4: an arrival reads the open list again without showing the loading state', () => {
    service.start();
    flushUnread(1, 'n-1');
    service.loadFirstPage();
    http
      .expectOne(request => request.url === '/notifications')
      .flush(buildNotificationPage([buildNotification()]));

    vi.advanceTimersByTime(NOTIFICATIONS_CONFIG.pollMs);
    flushUnread(2, 'n-2');
    expect(service.listStatus()).toBe(NotificationListStatus.Loaded);
    http
      .expectOne(request => request.url === '/notifications')
      .flush(buildNotificationPage([buildNotification({ id: 'n-2' }), buildNotification()]));
    expect(service.items().map(item => item.id)).toEqual(['n-2', 'n-1']);
  });
});
