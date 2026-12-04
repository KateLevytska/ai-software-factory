import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BookingTab } from '@shared/api/generated/api-models';
import { CatalogEndpoint } from '@shared/models/catalog-endpoint.enum';
import { MyBookingsService } from './my-bookings-service';

describe('MyBookingsService', () => {
  let state: MyBookingsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), MyBookingsService],
    });
    state = TestBed.inject(MyBookingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-07 AC-1: reads the bookings of the chosen tab', async () => {
    TestBed.tick();
    http
      .expectOne(req => req.url === '/bookings' && req.params.get('tab') === BookingTab.Upcoming)
      .flush({ items: [], total: 0, page: 0, size: 10 });
    http.expectOne(CatalogEndpoint.Destinations).flush({ cities: ['Київ'], hotels: [] });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(state.cityChoices()).toEqual([{ label: 'Київ', value: 'Київ' }]);
    state.chooseTab(BookingTab.Cancelled);
    TestBed.tick();
    http
      .expectOne(req => req.params.get('tab') === BookingTab.Cancelled)
      .flush({ items: [], total: 0, page: 0, size: 10 });
  });

  it('F-07 AC-2: reads the hotels and rooms a change may take @BKG-LC-002', async () => {
    TestBed.tick();
    http
      .expectOne(req => req.url === '/bookings')
      .flush({ items: [], total: 0, page: 0, size: 10 });
    http.expectOne(CatalogEndpoint.Destinations).flush({ cities: [], hotels: [] });
    state.askChoices('b-1', {
      city: 'Київ',
      hotelId: 'h-1',
      checkIn: '2027-03-02',
      checkOut: '2027-03-04',
      guests: 2,
    });
    TestBed.tick();
    http
      .expectOne(req => req.url === '/bookings/b-1/hotel-options')
      .flush({ items: [{ id: 'h-1', name: 'Forest', city: 'Київ' }] });
    http
      .expectOne(req => req.url === '/bookings/b-1/room-options')
      .flush({
        items: [
          {
            roomId: 'r-1',
            hotelId: 'h-1',
            name: '101',
            category: 'Стандарт',
            description: '',
            rooms: 1,
            capacity: 2,
            areaM2: 20,
            features: [],
            photos: [],
            pricePerNight: '1000.00',
            nights: 2,
            totalPrice: '2000.00',
            currency: 'UAH',
          },
        ],
      });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(state.hotelChoices()).toEqual([{ label: 'Forest', value: 'h-1' }]);
    expect(state.roomChoices()[0]?.value).toBe('r-1');
  });
});
