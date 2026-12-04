import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DestinationKind } from '@shared/api/generated/api-models';
import { DestinationsEndpoint } from '@shared/models/destinations-endpoint.enum';
import { HOTELS_TEXT } from '../../models/hotels.constants';
import { DestinationsService } from './destinations-service';

describe('DestinationsService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-19 AC-2: lists the cities, then the hotels, as grouped choices @BKG-RES-002', async () => {
    const list = TestBed.runInInjectionContext(() =>
      TestBed.inject(DestinationsService).listResource()
    );
    TestBed.tick();
    const req = http.expectOne(request => request.url === DestinationsEndpoint.List);
    expect(req.request.params.get('size')).toBe('100');
    req.flush({
      items: [
        { kind: DestinationKind.City, name: 'Львів', city: 'Львів' },
        { kind: DestinationKind.Hotel, name: 'City Garden', city: 'Львів', hotelId: 'h-2' },
      ],
      total: 2,
      page: 0,
      size: 100,
    });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(list.value()).toEqual([
      { value: 'CITY:Львів', label: 'Львів', group: HOTELS_TEXT.cities },
      { value: 'HOTEL:h-2', label: 'City Garden, Львів', group: HOTELS_TEXT.hotels },
    ]);
  });
});
