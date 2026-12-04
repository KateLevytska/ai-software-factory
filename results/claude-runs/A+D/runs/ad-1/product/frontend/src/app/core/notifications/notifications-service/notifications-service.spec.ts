import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BookingEventType } from '@shared/api/generated/api-models';
import { NotificationEndpoint } from '../notification-endpoint.enum';
import { NOTIFICATION_TITLES } from '../notifications.constants';
import { NotificationsService } from './notifications-service';

const NOTIFICATION = {
  id: 'n-1',
  type: BookingEventType.BookingRejected,
  bookingId: 'b-1',
  hotelName: 'Forest Lodge',
  checkIn: '2027-03-12',
  checkOut: '2027-03-15',
  reason: 'Ремонт',
  createdAt: '2027-03-01T10:00:00Z',
  read: false,
};

describe('NotificationsService', () => {
  let service: NotificationsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(NotificationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-04 AC-1: counts the unread ones and notices a new arrival @BKG-NTF-001', () => {
    service.refreshCount().subscribe();
    http.expectOne(NotificationEndpoint.UnreadCount).flush({ count: 2 });
    expect(service.unreadCount()).toBe(2);
    expect(service.arrivals()).toBe(1);
    service.refreshCount().subscribe();
    http.expectOne(NotificationEndpoint.UnreadCount).flush({ count: 2 });
    expect(service.arrivals()).toBe(1);
  });

  it('F-04 AC-2: lists them with their type in words and the reason of a rejection @BKG-NTF-001', () => {
    service.loadPage(false, Date.parse('2027-03-01T12:00:00Z')).subscribe();
    const request = http.expectOne(req => req.url === NotificationEndpoint.List);
    expect(request.request.params.get('page')).toBe('0');
    request.flush({ items: [NOTIFICATION], total: 2, page: 0, size: 20 });
    expect(service.items()[0]).toMatchObject({
      title: NOTIFICATION_TITLES[BookingEventType.BookingRejected],
      reason: 'Ремонт',
      unread: true,
    });
    expect(service.hasMore()).toBe(true);
    expect(service.findBookingId('n-1')).toBe('b-1');
    service.loadPage(true, 0).subscribe();
    const next = http.expectOne(req => req.url === NotificationEndpoint.List);
    expect(next.request.params.get('page')).toBe('1');
    next.flush({ items: [{ ...NOTIFICATION, id: 'n-2' }], total: 2, page: 1, size: 20 });
    expect(service.items()).toHaveLength(2);
  });

  it('F-04 AC-3: marks one or all read and lowers the count', () => {
    service.refreshCount().subscribe();
    http.expectOne(NotificationEndpoint.UnreadCount).flush({ count: 1 });
    service.loadPage(false, 0).subscribe();
    http
      .expectOne(req => req.url === NotificationEndpoint.List)
      .flush({ items: [NOTIFICATION], total: 1, page: 0, size: 20 });
    service.markRead('n-1').subscribe();
    http.expectOne('/notifications/n-1/read').flush(null);
    expect(service.unreadCount()).toBe(0);
    expect(service.items()[0]?.unread).toBe(false);
    service.markAllRead().subscribe();
    http.expectOne(NotificationEndpoint.ReadAll).flush(null);
    service.clear();
    expect(service.items()).toEqual([]);
  });
});
