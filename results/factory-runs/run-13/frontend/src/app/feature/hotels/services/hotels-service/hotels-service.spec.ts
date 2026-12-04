import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, LOCALE_ID, signal } from '@angular/core';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Amenity } from '@shared/api/generated/api-models';
import { HotelsEndpoint } from '../../models/hotels-endpoint.enum';
import { EMPTY_SEARCH_CRITERIA } from '../../models/hotels-defaults.constants';
import type { HotelSearchCriteria } from '../../models/hotels.model';
import { buildHotelCard, buildHotelPage } from '../../testing/build-hotel-card';
import { HotelsService } from './hotels-service';

describe('HotelsService', () => {
  let service: HotelsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    service = TestBed.inject(HotelsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-19 AC-4: asks nothing while there are no criteria', () => {
    const criteria = signal<HotelSearchCriteria | undefined>(undefined);
    TestBed.runInInjectionContext(() => service.searchResource(criteria));
    TestBed.tick();
    http.expectNone(() => true);
  });

  it("F-19 AC-2: asks for the criteria with the API's names, the page from 0 and the repeated amenities @BKG-RES-002", () => {
    const criteria = signal<HotelSearchCriteria | undefined>({
      ...EMPTY_SEARCH_CRITERIA,
      city: 'Львів',
      stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
      guests: 2,
      priceFrom: 500,
      priceTo: 2000,
      amenities: [Amenity.Wifi, Amenity.Pool],
      page: 3,
    });
    TestBed.runInInjectionContext(() => service.searchResource(criteria));
    TestBed.tick();

    const req = http.expectOne(request => request.url === HotelsEndpoint.Search);
    const { params } = req.request;
    expect(params.get('city')).toBe('Львів');
    expect(params.get('checkIn')).toBe('2026-12-10');
    expect(params.get('checkOut')).toBe('2026-12-13');
    expect(params.get('guests')).toBe('2');
    expect(params.getAll('amenities')).toEqual(['wifi', 'pool']);
    expect(params.get('priceFrom')).toBe('500');
    expect(params.get('priceTo')).toBe('2000');
    expect(params.get('sort')).toBe('popularity,desc');
    expect(params.get('page')).toBe('2');
    expect(params.get('size')).toBe('10');
    expect(params.has('hotelId')).toBe(false);
    req.flush(buildHotelPage([]));
  });

  it('F-19 AC-3: maps a card to what the list shows: price by the formatter, the score in words, the link', async () => {
    const criteria = signal<HotelSearchCriteria | undefined>(EMPTY_SEARCH_CRITERIA);
    const list = TestBed.runInInjectionContext(() => service.searchResource(criteria));
    TestBed.tick();
    http
      .expectOne(request => request.url === HotelsEndpoint.Search)
      .flush(
        buildHotelPage(
          [buildHotelCard(), buildHotelCard({ id: 'h-2', score: null, reviewCount: null })],
          24
        )
      );
    await TestBed.inject(ApplicationRef).whenStable();

    const [first, second] = list.value()?.items ?? [];
    expect(first?.priceText).toMatch(/^3\s?200\s*₴$/);
    expect(first?.score).toEqual({ valueText: '4,6', word: 'Чудово', countText: '128 відгуків' });
    expect(first?.link).toEqual(['/', 'hotels', 'h-1']);
    expect(second?.score).toBeNull();
    expect(list.value()?.pageCount).toBe(3);
  });
});
