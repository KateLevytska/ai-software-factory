import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';
import type { RoomSelection } from '../../models/rooms.model';
import { BookingsService } from './bookings-service';

const [ROOM] = toRoomOffers(
  buildRoomPage([buildRoomOffer()]),
  PRODUCT_CONFIG.identity.locale
).items;
const SELECTION: RoomSelection = {
  room: ROOM!,
  stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
  guests: 2,
};

describe('BookingsService', () => {
  let service: BookingsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BookingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-22 AC-3: books the room for the stay and guests with POST /bookings and no phone @BKG-LC-001', () => {
    let done = false;
    service.create(SELECTION).subscribe(() => (done = true));

    const request = http.expectOne(BookingEndpoint.List);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      roomId: 'r-1',
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
      guests: 2,
    });
    request.flush({}, { status: 201, statusText: 'Created' });
    expect(done).toBe(true);
  });

  it('F-22 AC-3: sends the phone the customer gave, so the API keeps it in the account', () => {
    service.create(SELECTION, '+380501234567').subscribe();

    const request = http.expectOne(BookingEndpoint.List);
    expect((request.request.body as { phone?: string }).phone).toBe('+380501234567');
    request.flush({});
  });
});
