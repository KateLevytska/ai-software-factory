import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { buildBooking } from '@shared/testing/build-booking';
import { CustomerChangeService } from './customer-change-service';

describe('CustomerChangeService', () => {
  let flow: CustomerChangeService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    flow = TestBed.inject(CustomerChangeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-26 AC-2: chooses the city and the hotel again and goes back to the customer’s bookings', () => {
    expect(flow.chooses).toBe(true);
    expect(flow.backLink).toEqual(['/', 'profile']);
  });

  it('F-26 AC-3: reads and changes the booking through the customer’s API @BKG-AUTH-001', () => {
    const resource = TestBed.runInInjectionContext(() => flow.createBookingResource(signal('b-1')));
    TestBed.tick();
    http.expectOne('/bookings/b-1').flush(buildBooking());
    expect(resource).toBeDefined();

    flow
      .change('b-1', { roomId: 'r-1', checkIn: '2026-12-10', checkOut: '2026-12-13', guests: 2 })
      .subscribe();
    expect(http.expectOne(request => request.method === 'PUT').request.url).toBe('/bookings/b-1');
  });
});
