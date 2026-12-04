import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildHotelDetails } from '../../testing/build-hotel-details';
import { HotelDetailsService } from './hotel-details-service';

describe('HotelDetailsService', () => {
  let service: HotelDetailsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    service = TestBed.inject(HotelDetailsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-21 AC-1: asks nothing without an id, then reads GET /hotels/{hotelId} and maps it to the page’s model @BKG-RES-001', async () => {
    const id = signal<string | undefined>(undefined);
    const hotel = TestBed.runInInjectionContext(() => service.createHotelResource(id));
    TestBed.tick();
    http.expectNone(() => true);

    id.set('h 1');
    TestBed.tick(); // starts the request; whenStable() would wait for it forever
    const req = http.expectOne('/hotels/h%201');
    expect(req.request.method).toBe('GET');
    req.flush(buildHotelDetails());
    await TestBed.inject(ApplicationRef).whenStable();

    expect(hotel.value()?.name).toBe('Forest Lodge');
    expect(hotel.value()?.score?.valueText).toBe('4,6');
  });
});
