import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { PopularHotelsService } from './popular-hotels-service';
import { PopularHotelsEndpoint } from '../../models/popular-hotels-endpoint.enum';

describe('PopularHotelsService', () => {
  let service: PopularHotelsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    service = TestBed.inject(PopularHotelsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-20 AC-1: asks for the configured number of hotels and maps the answer to cards @BKG-HOME-001', async () => {
    const list = TestBed.runInInjectionContext(() => service.listResource());
    TestBed.tick(); // starts the request; whenStable() would wait for it forever
    const req = http.expectOne(request => request.url === PopularHotelsEndpoint.List);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('limit')).toBe(String(PRODUCT_CONFIG.domain.pages.popularHotels));
    req.flush({
      items: [{ id: 'a', name: 'Forest Lodge', city: 'Яремче', stars: 4, freeRoomsTonight: 5 }],
    });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(list.value()).toEqual([
      {
        id: 'a',
        name: 'Forest Lodge',
        city: 'Яремче',
        stars: 4,
        photo: null,
        roomsText: '5 вільних номерів сьогодні',
        link: ['/', 'hotels', 'a'],
      },
    ]);
  });
});
