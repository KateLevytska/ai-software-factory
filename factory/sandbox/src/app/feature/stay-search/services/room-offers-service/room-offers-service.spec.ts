import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RoomOffersService } from './room-offers-service';
import { RoomOfferEndpoint } from '../../models/room-offer-endpoint.enum';

describe('RoomOffersService', () => {
  let service: RoomOffersService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RoomOffersService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('stays idle without a stay, then requests offers and maps the DTO', async () => {
    const query = signal<Record<string, string> | undefined>(undefined);
    const offers = TestBed.runInInjectionContext(() => service.listResource(query));
    TestBed.tick();
    http.expectNone(() => true);

    query.set({ checkIn: '2026-12-01', checkOut: '2026-12-04', guests: '2' });
    TestBed.tick();
    const req = http.expectOne(request => request.url === RoomOfferEndpoint.List);
    expect(req.request.params.get('checkOut')).toBe('2026-12-04');
    req.flush([
      { roomId: 'r-1', roomType: 'Double', capacity: 2, pricePerNight: 120, currency: 'EUR' },
    ]);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(offers.value()).toEqual([
      { id: 'r-1', roomType: 'Double', capacity: 2, pricePerNight: 120, currency: 'EUR' },
    ]);
  });
});
