import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AdminRoomsService } from './admin-rooms-service';

describe('AdminRoomsService', () => {
  let service: AdminRoomsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    service = TestBed.inject(AdminRoomsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-35 AC-1: reads nothing without a hotel, then GET /admin/hotels/{hotelId}/rooms and maps the rooms to rows', async () => {
    const hotelId = signal<string | undefined>(undefined);
    const rooms = TestBed.runInInjectionContext(() => service.listResource(hotelId));
    TestBed.tick();
    http.expectNone(() => true);

    hotelId.set('h-1');
    TestBed.tick();
    const request = http.expectOne(candidate => candidate.url === '/admin/hotels/h-1/rooms');
    expect(request.request.params.get('size')).toBe('100');
    request.flush({
      items: [
        {
          id: 'r-1',
          hotelId: 'h-1',
          name: 'Люкс 204',
          category: 'SUITE',
          roomsCount: 2,
          capacity: 4,
          area: 48,
          features: [],
          description: '',
          pricePerNight: { amount: 4800, currency: 'UAH' },
          photos: [],
        },
      ],
      total: 1,
      page: 0,
      size: 100,
    });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(rooms.value()?.items[0]?.name).toBe('Люкс 204');
    expect(rooms.value()?.total).toBe(1);
  });

  it('F-35 AC-5: deletes a room with DELETE /admin/rooms/{roomId}', () => {
    let done = false;
    service.remove('r-1').subscribe(() => (done = true));

    const request = http.expectOne('/admin/rooms/r-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);

    expect(done).toBe(true);
  });
});
