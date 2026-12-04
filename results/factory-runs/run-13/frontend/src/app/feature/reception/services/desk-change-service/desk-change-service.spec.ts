import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { buildDeskBooking } from '../../testing/build-desk-booking';
import { DeskChangeService } from './desk-change-service';

describe('DeskChangeService', () => {
  let flow: DeskChangeService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    flow = TestBed.inject(DeskChangeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-31 AC-2: keeps the booking’s hotel and goes back to the front desk @BKG-DESK-001', () => {
    expect(flow.chooses).toBe(false);
    expect(flow.backLink).toEqual(['/', 'reception']);
  });

  it('F-31 AC-2: reads, offers rooms for and changes the booking through the desk’s API @BKG-DESK-001', () => {
    const bookingId = signal('b-1');
    const stay = { checkIn: '2026-12-10', checkOut: '2026-12-13' };
    TestBed.runInInjectionContext(() => {
      flow.createBookingResource(bookingId);
      flow.createRoomsResource(bookingId, signal({ hotelId: 'h-1', stay, guests: 2 }));
    });
    TestBed.tick();
    http.expectOne('/desk/bookings/b-1').flush(buildDeskBooking());
    expect(
      http
        .expectOne(request => request.url === '/desk/bookings/b-1/available-rooms')
        .request.params.get('guests')
    ).toBe('2');

    flow.change('b-1', { roomId: 'r-1', ...stay, guests: 2 }).subscribe();
    const put = http.expectOne(request => request.method === 'PUT');
    expect(put.request.url).toBe('/desk/bookings/b-1');
  });
});
