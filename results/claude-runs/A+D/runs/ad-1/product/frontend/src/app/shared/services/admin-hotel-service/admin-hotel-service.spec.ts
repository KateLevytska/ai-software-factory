import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Observable } from 'rxjs';
import { HotelInput, RoomInput } from '@shared/api/generated/api-models';
import { AdminHotelService } from './admin-hotel-service';

describe('AdminHotelService', () => {
  let service: AdminHotelService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminHotelService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-09 AC-1: reads the hotels, one hotel with its rooms and the staff; nothing without an id', async () => {
    const id = signal<string | undefined>(undefined);
    TestBed.runInInjectionContext(() => {
      service.readHotels();
      service.readHotel(id);
      service.readRooms(id);
      service.readStaff();
    });
    TestBed.tick();
    http.expectOne('/admin/hotels').flush({ items: [] });
    http.expectOne('/admin/staff').flush({ items: [] });
    id.set('h-1');
    TestBed.tick();
    http.expectOne('/admin/hotels/h-1').flush({});
    http.expectOne('/admin/hotels/h-1/rooms').flush({ items: [] });
    await TestBed.inject(ApplicationRef).whenStable();
  });

  it('F-09 AC-1: sends each write to its path and method @BKG-RES-003', () => {
    const hotel = { name: 'Опера' } as HotelInput;
    const room = { name: 'Люкс' } as RoomInput;
    const calls: { send: () => Observable<unknown>; method: string; url: string }[] = [
      { send: () => service.createHotel(hotel), method: 'POST', url: '/admin/hotels' },
      { send: () => service.updateHotel('h-1', hotel), method: 'PUT', url: '/admin/hotels/h-1' },
      { send: () => service.deleteHotel('h-1'), method: 'DELETE', url: '/admin/hotels/h-1' },
      {
        send: () => service.createRoom('h-1', room),
        method: 'POST',
        url: '/admin/hotels/h-1/rooms',
      },
      { send: () => service.updateRoom('r-1', room), method: 'PUT', url: '/admin/rooms/r-1' },
      { send: () => service.deleteRoom('r-1'), method: 'DELETE', url: '/admin/rooms/r-1' },
    ];
    for (const call of calls) {
      call.send().subscribe();
      const request = http.expectOne(call.url);
      expect(request.request.method).toBe(call.method);
      request.flush(null);
    }
  });
});
