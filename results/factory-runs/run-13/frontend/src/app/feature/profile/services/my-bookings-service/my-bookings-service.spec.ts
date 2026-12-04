import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, type HttpRequest } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BookingStatus, BookingTab } from '@shared/api/generated/api-models';
import type { MyBookingsParams } from '../../models/my-bookings.model';
import { buildBooking } from '@shared/testing/build-booking';
import { MyBookingsService } from './my-bookings-service';

const isList = (request: HttpRequest<unknown>) => request.url === '/bookings';

describe('MyBookingsService', () => {
  let service: MyBookingsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MyBookingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-25 AC-1: asks GET /bookings with the tab and the page counted from 0, and maps the answer to cards', async () => {
    const ask = signal<MyBookingsParams>({ tab: BookingTab.Past, page: 2, bookingId: null });
    const list = TestBed.runInInjectionContext(() => service.createListResource(ask));
    TestBed.tick();

    const request = http.expectOne(req => req.url === '/bookings');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('tab')).toBe('past');
    expect(request.request.params.get('page')).toBe('1');
    request.flush({ items: [buildBooking()], total: 11, page: 1, size: 10 });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(list.value()?.items[0]?.hotelName).toBe('Forest Lodge');
    expect(list.value()?.pageCount).toBe(2);
  });

  it('F-25 AC-1: does not read the list again when only the open booking changes', async () => {
    const params = signal<MyBookingsParams>({ tab: BookingTab.Upcoming, page: 1, bookingId: null });
    TestBed.runInInjectionContext(() => service.createListResource(params));
    TestBed.tick();
    http.expectOne(isList).flush({ items: [], total: 0, page: 0, size: 10 });
    await TestBed.inject(ApplicationRef).whenStable();

    params.set({ ...params(), bookingId: 'b-1' });
    TestBed.tick();
    http.expectNone(isList);
    params.set({ ...params(), bookingId: null });
    TestBed.tick();
    http.expectNone(isList);
  });

  it('F-25 AC-3: reads GET /bookings/{id} only once a booking is asked, and maps it to its details', async () => {
    const ask = signal<MyBookingsParams>({ tab: BookingTab.Upcoming, page: 1, bookingId: null });
    const details = TestBed.runInInjectionContext(() => service.createDetailsResource(ask));
    TestBed.tick();
    http.expectNone('/bookings/b-1');

    ask.set({ ...ask(), bookingId: 'b-1' });
    TestBed.tick();
    const request = http.expectOne('/bookings/b-1');
    expect(request.request.method).toBe('GET');
    request.flush(buildBooking());
    await TestBed.inject(ApplicationRef).whenStable();

    expect(details.value()?.room).toBe('Двомісний з балконом');
  });

  it('F-26 AC-5: cancels with POST /bookings/{id}/cancel and answers the booking as it is now @BKG-LC-001', () => {
    let answered: string | undefined;
    service.cancel('b-1').subscribe(booking => (answered = booking.status));
    const request = http.expectOne('/bookings/b-1/cancel');
    expect(request.request.method).toBe('POST');
    request.flush(buildBooking({ status: BookingStatus.Cancelled }));
    expect(answered).toBe(BookingStatus.Cancelled);
  });

  it('F-27 AC-3: posts the stars alone to /bookings/{id}/review without an empty comment @BKG-REV-001', () => {
    let reviewed = '';
    service.review('b-7', { rating: 5, comment: ' ' }).subscribe(review => (reviewed = review.id));

    const request = http.expectOne('/bookings/b-7/review');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ rating: 5 });
    request.flush({
      id: 'r-1',
      bookingId: 'b-7',
      rating: 5,
      comment: null,
      createdAt: '2026-12-10T10:00:00Z',
    });
    expect(reviewed).toBe('r-1');
  });

  it('F-27 AC-2: reads the hotel being reviewed and says its score in words; idle while none is', async () => {
    const hotelId = signal<string | null>(null);
    const score = TestBed.runInInjectionContext(() => service.createHotelScoreResource(hotelId));
    TestBed.tick();
    http.expectNone(() => true);

    hotelId.set('h-1');
    TestBed.tick();
    http.expectOne('/hotels/h-1').flush({ score: 4.6, reviewCount: 12 });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(score.value()?.valueText).toMatch(/^4[.,]6$/);
    expect(score.value()?.countText).toContain('12');
  });

  it('F-27 AC-2: has no score for a hotel without reviews', async () => {
    const hotelId = signal<string | null>('h-2');
    const score = TestBed.runInInjectionContext(() => service.createHotelScoreResource(hotelId));
    TestBed.tick();
    http.expectOne('/hotels/h-2').flush({ score: null, reviewCount: null });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(score.value()).toBeNull();
  });
});
