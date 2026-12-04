import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminHotelsEndpoint } from '@shared/models/admin-hotels-endpoint.enum';
import { HotelFormsService } from './hotel-forms-service';
import { toHotelSave } from '../../utils/to-hotel-save.util';
import { EMPTY_HOTEL_FORM } from '../../models/hotel-form.model';

describe('HotelFormsService', () => {
  let service: HotelFormsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(HotelFormsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-34 AC-1: reads nothing for a new hotel, and GET /admin/hotels/{hotelId} once there is an id', async () => {
    const hotelId = signal<string | undefined>(undefined);
    const hotel = TestBed.runInInjectionContext(() => service.createHotelResource(hotelId));
    TestBed.tick();
    http.expectNone(() => true);

    hotelId.set('h 1');
    TestBed.tick();
    http.expectOne('/admin/hotels/h%201').flush({ id: 'h 1', name: 'Forest Lodge' });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(hotel.value()?.name).toBe('Forest Lodge');
  });

  it('F-34 AC-1 @BKG-STAFF-001: lists the active receptionists by their full names as options', async () => {
    const receptionists = TestBed.runInInjectionContext(() =>
      service.createReceptionistsResource()
    );
    TestBed.tick();
    const request = http.expectOne(
      candidate => candidate.url === AdminHotelsEndpoint.Receptionists
    );
    expect(request.request.params.get('size')).toBe('100');
    request.flush({
      items: [
        { id: 'r-1', firstName: 'Олена', lastName: 'Іваненко', email: 'o@h.ua', hotelIds: [] },
      ],
      total: 1,
      page: 0,
      size: 100,
    });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(receptionists.value()).toEqual([{ value: 'r-1', label: 'Олена Іваненко' }]);
  });

  it('F-34 AC-3 @BKG-RES-003: creates with POST /admin/hotels and saves with PUT, the fields and the photos in one body', () => {
    const body = toHotelSave({ ...EMPTY_HOTEL_FORM, name: 'A', stars: '3' }, ['p-1']);
    service.create(body).subscribe();
    const created = http.expectOne(AdminHotelsEndpoint.List);
    expect(created.request.method).toBe('POST');
    expect(created.request.body.photoIds).toEqual(['p-1']);
    created.flush({});

    service.update('h-1', body).subscribe();
    const saved = http.expectOne('/admin/hotels/h-1');
    expect(saved.request.method).toBe('PUT');
    expect(saved.request.body).toBe(body);
    saved.flush({});
  });
});
