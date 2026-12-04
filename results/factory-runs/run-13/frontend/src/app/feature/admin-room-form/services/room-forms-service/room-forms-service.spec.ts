import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RoomCategory, type RoomSave } from '@shared/api/generated/api-models';
import { RoomFormsService } from './room-forms-service';

const BODY: RoomSave = {
  name: 'Стандарт 101',
  category: RoomCategory.Double,
  roomsCount: 1,
  capacity: 2,
  area: 25,
  features: ['wifi'],
  description: '',
  pricePerNight: 2200,
  photoIds: ['p-1', 'p-2'],
};

describe('RoomFormsService', () => {
  let service: RoomFormsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RoomFormsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-35 AC-2: reads nothing for a new room, and GET /admin/rooms/{roomId} once there is an id', async () => {
    const roomId = signal<string | undefined>(undefined);
    const room = TestBed.runInInjectionContext(() => service.createRoomResource(roomId));
    TestBed.tick();
    http.expectNone(() => true);

    roomId.set('r 1');
    TestBed.tick();
    http.expectOne('/admin/rooms/r%201').flush({ id: 'r 1', name: 'Стандарт 101' });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(room.value()?.name).toBe('Стандарт 101');
  });

  it('F-35 AC-3: adds a room to its hotel with POST /admin/hotels/{hotelId}/rooms, the photos in the same body', () => {
    service.create('h-1', BODY).subscribe();

    const request = http.expectOne('/admin/hotels/h-1/rooms');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(BODY);
    request.flush({});
  });

  it('F-35 AC-3: saves a room with PUT /admin/rooms/{roomId}, the photos in the same body', () => {
    service.update('r-1', BODY).subscribe();

    const request = http.expectOne('/admin/rooms/r-1');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.photoIds).toEqual(['p-1', 'p-2']);
    request.flush({});
  });
});
