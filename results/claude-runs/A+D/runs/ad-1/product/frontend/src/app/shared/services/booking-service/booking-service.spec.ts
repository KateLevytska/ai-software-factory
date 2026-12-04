import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { BookingTab } from '@shared/api/generated/api-models';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';
import { BookingService, ChangeOptionsQuery } from './booking-service';

const STAY = { roomId: 'r-1', checkIn: '2027-03-02', checkOut: '2027-03-04', guests: 2 };

describe('BookingService', () => {
  let service: BookingService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BookingService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-06 AC-1: books, reads, changes, cancels and reviews @BKG-LC-001', () => {
    service.book({ ...STAY, phone: '+380501234567' }).subscribe();
    expect(http.expectOne(BookingEndpoint.Bookings).request.body).toMatchObject({
      phone: '+380501234567',
    });
    service.read('b-1').subscribe();
    http.expectOne('/bookings/b-1').flush({});
    service.change('b-1', STAY).subscribe();
    expect(http.expectOne('/bookings/b-1').request.method).toBe('PUT');
    service.cancel('b-1').subscribe();
    http.expectOne('/bookings/b-1/cancel').flush({});
    service.review('b-1', { rating: 5 }).subscribe();
    http.expectOne('/bookings/b-1/review').flush({});
  });

  it('F-07 AC-1: reads the bookings of a tab and the choices of a change @BKG-LC-002', () => {
    const query = signal<ChangeOptionsQuery | undefined>({
      bookingId: 'b-1',
      checkIn: '2027-03-02',
      checkOut: '2027-03-04',
      guests: 2,
      city: 'Київ',
      hotelId: 'h-1',
    });
    TestBed.runInInjectionContext(() => {
      service.readBookings(signal({ tab: BookingTab.Past, page: 0, size: 10 }));
      service.readHotelOptions(query);
      service.readRoomOptions(query);
    });
    TestBed.tick();
    http
      .expectOne(
        req => req.url === BookingEndpoint.Bookings && req.params.get('tab') === BookingTab.Past
      )
      .flush({ items: [], total: 0, page: 0, size: 10 });
    http
      .expectOne(
        req => req.url === '/bookings/b-1/hotel-options' && req.params.get('city') === 'Київ'
      )
      .flush({ items: [] });
    http
      .expectOne(
        req => req.url === '/bookings/b-1/room-options' && req.params.get('hotelId') === 'h-1'
      )
      .flush({ items: [] });
  });
});
