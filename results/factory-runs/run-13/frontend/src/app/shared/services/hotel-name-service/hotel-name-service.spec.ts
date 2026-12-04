import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HotelNameService } from './hotel-name-service';

describe('HotelNameService', () => {
  let service: HotelNameService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(HotelNameService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-35 AC-1: reads nothing without an id, then GET /admin/hotels/{hotelId} and keeps only the name', async () => {
    const hotelId = signal<string | undefined>(undefined);
    const name = TestBed.runInInjectionContext(() => service.createNameResource(hotelId));
    TestBed.tick();
    http.expectNone(() => true);

    hotelId.set('h 1');
    TestBed.tick();
    http
      .expectOne('/admin/hotels/h%201')
      .flush({ id: 'h 1', name: 'Forest Lodge', city: 'Яремче' });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(name.value()).toBe('Forest Lodge');
  });
});
