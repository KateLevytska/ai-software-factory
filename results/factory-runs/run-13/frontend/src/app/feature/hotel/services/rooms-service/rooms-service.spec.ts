import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RoomCategory } from '@shared/api/generated/api-models';
import { HOTEL_CONFIG } from '../../hotel.config';
import type { RoomSearchCriteria } from '../../models/rooms.model';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { RoomsService } from './rooms-service';

const CRITERIA: RoomSearchCriteria = {
  stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
  guests: 2,
  rooms: HOTEL_CONFIG.rooms.max,
  category: RoomCategory.Double,
};

describe('RoomsService', () => {
  let service: RoomsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    service = TestBed.inject(RoomsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-21 AC-5: asks nothing while the search has no dates @BKG-INV-003', () => {
    const criteria = signal<RoomSearchCriteria | undefined>({ ...CRITERIA, stay: null });
    TestBed.runInInjectionContext(() => service.createRoomsResource(signal('h-1'), criteria));
    TestBed.tick();
    http.expectNone(() => true);
  });

  it('F-21 AC-3: asks GET /hotels/{hotelId}/rooms with the stay, the guests, the rooms bucket «3+» (URL-encoded) and the category @BKG-RES-001', async () => {
    const criteria = signal<RoomSearchCriteria | undefined>(CRITERIA);
    const rooms = TestBed.runInInjectionContext(() =>
      service.createRoomsResource(signal('h-1'), criteria)
    );
    TestBed.tick();
    const req = http.expectOne(request => request.url === '/hotels/h-1/rooms');
    const { params } = req.request;
    expect([params.get('checkIn'), params.get('checkOut')]).toEqual(['2026-12-10', '2026-12-13']);
    expect(params.get('guests')).toBe('2');
    expect(params.get('rooms')).toBe('3+');
    expect(req.request.urlWithParams).toContain('rooms=3%2B');
    expect(params.get('category')).toBe('DOUBLE');
    expect(params.get('size')).toBe(String(HOTEL_CONFIG.roomsSize));
    req.flush(buildRoomPage([buildRoomOffer(), buildRoomOffer({ id: 'r-2' })]));
    await TestBed.inject(ApplicationRef).whenStable();

    expect(rooms.value()?.items.map(item => item.id)).toEqual(['r-1', 'r-2']);
    expect(rooms.value()?.items[0]?.nightsText).toBe('3 ночі');
  });
});
