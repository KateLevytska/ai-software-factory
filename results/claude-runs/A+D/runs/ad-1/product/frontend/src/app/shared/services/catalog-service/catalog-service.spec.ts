import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { CatalogEndpoint } from '@shared/models/catalog-endpoint.enum';
import { CatalogQuery, CatalogService } from './catalog-service';

describe('CatalogService', () => {
  let service: CatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-05 AC-1: asks for the hotels with only the parameters that have a value @BKG-RES-002', () => {
    const query = signal<CatalogQuery | undefined>(undefined);
    TestBed.runInInjectionContext(() => service.readHotels(query));
    TestBed.tick();
    http.expectNone(() => true);
    query.set({
      city: 'Київ',
      checkIn: undefined,
      amenities: ['wifi', 'pool'],
      page: 0,
      priceMin: '',
    });
    TestBed.tick();
    const request = http.expectOne(req => req.url === CatalogEndpoint.Hotels);
    expect(request.request.params.get('city')).toBe('Київ');
    expect(request.request.params.getAll('amenities')).toEqual(['wifi', 'pool']);
    expect(request.request.params.has('checkIn')).toBe(false);
    expect(request.request.params.has('priceMin')).toBe(false);
    request.flush({ items: [], total: 0, page: 0, size: 10 });
  });

  it('reads the popular hotels, the destinations, a hotel and its room offers', () => {
    const hotelId = signal<string | undefined>('h-1');
    const offers = signal<{ hotelId: string; query: CatalogQuery } | undefined>({
      hotelId: 'h-1',
      query: { checkIn: '2027-03-02', checkOut: '2027-03-04', guests: 2 },
    });
    TestBed.runInInjectionContext(() => {
      service.readPopular(4);
      service.readDestinations();
      service.readHotel(hotelId);
      service.readOffers(offers);
    });
    TestBed.tick();
    http
      .expectOne(
        req => req.url === CatalogEndpoint.PopularHotels && req.params.get('limit') === '4'
      )
      .flush({ items: [] });
    http.expectOne(CatalogEndpoint.Destinations).flush({ cities: [], hotels: [] });
    http.expectOne('/hotels/h-1').flush({});
    http
      .expectOne(req => req.url === '/hotels/h-1/room-offers' && req.params.get('guests') === '2')
      .flush({ items: [], categories: [] });
  });
});
