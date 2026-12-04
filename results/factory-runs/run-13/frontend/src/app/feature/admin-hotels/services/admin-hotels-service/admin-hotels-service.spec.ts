import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AdminHotelsService } from './admin-hotels-service';
import { AdminHotelsEndpoint } from '@shared/models/admin-hotels-endpoint.enum';

describe('AdminHotelsService', () => {
  let service: AdminHotelsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    service = TestBed.inject(AdminHotelsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-33 AC-1: asks for a page counted from 0 with the product page size and maps the rows', async () => {
    const page = signal(3);
    const list = TestBed.runInInjectionContext(() => service.listResource(page));
    TestBed.tick(); // starts the request; whenStable() would wait for it forever
    const req = http.expectOne(request => request.url === AdminHotelsEndpoint.List);
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('size')).toBe(String(PRODUCT_CONFIG.domain.pages.hotels));
    req.flush({
      items: [
        {
          id: 'h-1',
          name: 'Forest Lodge',
          city: 'Яремче',
          country: 'Україна',
          stars: 4,
          roomsCount: 12,
        },
      ],
      total: 21,
      page: 2,
      size: PRODUCT_CONFIG.domain.pages.hotels,
    });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(list.value()?.items[0]?.roomsText).toBe('12 номерів');
    expect(list.value()?.pageCount).toBe(Math.ceil(21 / PRODUCT_CONFIG.domain.pages.hotels));
  });

  it('F-33 AC-2: deletes a hotel with DELETE /admin/hotels/{hotelId} @BKG-RES-003', () => {
    let done = false;
    service.remove('a b').subscribe(() => (done = true));

    const req = http.expectOne('/admin/hotels/a%20b');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(done).toBe(true);
  });
});
