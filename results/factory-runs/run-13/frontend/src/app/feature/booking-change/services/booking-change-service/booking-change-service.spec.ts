import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { buildBooking } from '@shared/testing/build-booking';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import type { HotelChoicesParams, RoomChoicesParams } from '../../models/booking-change.model';
import { BookingChangeService } from './booking-change-service';

const STAY = { checkIn: '2026-12-10', checkOut: '2026-12-13' };

describe('BookingChangeService', () => {
  let service: BookingChangeService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BookingChangeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const flushResources = () => TestBed.inject(ApplicationRef).whenStable();

  it('F-26 AC-2: reads the booking and holds its own values', async () => {
    const booking = TestBed.runInInjectionContext(() =>
      service.createBookingResource(signal('b-1'))
    );
    TestBed.tick();
    http.expectOne('/bookings/b-1').flush(buildBooking());
    await flushResources();
    expect(booking.value()?.hotel?.name).toBe('Forest Lodge');
  });

  it('F-26 AC-2: asks the hotels of the city for the stay and guests, and nothing while a step before is missing', async () => {
    const params = signal<HotelChoicesParams | undefined>(undefined);
    const hotels = TestBed.runInInjectionContext(() =>
      service.createHotelsResource(signal('b-1'), params)
    );
    TestBed.tick();
    http.expectNone(request => request.url.endsWith('available-hotels'));
    params.set({ city: 'Львів', stay: STAY, guests: 2 });
    TestBed.tick();
    const request = http.expectOne(req => req.url === '/bookings/b-1/available-hotels');
    expect(request.request.params.get('city')).toBe('Львів');
    expect(request.request.params.get('checkIn')).toBe('2026-12-10');
    expect(request.request.params.get('guests')).toBe('2');
    request.flush({
      items: [{ id: 'h-2', name: 'City Garden', city: 'Львів', timeZone: 'Europe/Kyiv' }],
      total: 1,
      page: 0,
      size: 100,
    });
    await flushResources();
    expect(hotels.value()).toEqual([{ value: 'h-2', label: 'City Garden' }]);
  });

  it('F-26 AC-2: asks the rooms of the hotel for the stay and maps the offers', async () => {
    const params = signal<RoomChoicesParams | undefined>({ hotelId: 'h-2', stay: STAY, guests: 3 });
    const rooms = TestBed.runInInjectionContext(() =>
      service.createRoomsResource(signal('b-1'), params)
    );
    TestBed.tick();
    const request = http.expectOne(req => req.url === '/bookings/b-1/available-rooms');
    expect(request.request.params.get('hotelId')).toBe('h-2');
    request.flush(buildRoomPage([buildRoomOffer()]));
    await flushResources();
    expect(rooms.value()?.items[0]?.name).toBe('Номер із видом на ліс');
  });

  it('F-26 AC-3: changes the booking with PUT of the room, the dates and the guests', () => {
    let answered = false;
    service.change('b-1', { roomId: 'r-2', ...STAY, guests: 2 }).subscribe(() => (answered = true));
    const request = http.expectOne('/bookings/b-1');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ roomId: 'r-2', ...STAY, guests: 2 });
    request.flush(buildBooking());
    expect(answered).toBe(true);
  });
});
