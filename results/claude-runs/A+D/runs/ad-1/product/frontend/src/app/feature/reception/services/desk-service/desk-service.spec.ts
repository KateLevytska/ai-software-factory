import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BookingStatus } from '@shared/api/generated/api-models';
import { DESK_BOOKING } from '../../../../testing/desk-fixture';
import { DeskChangeQuery, DeskRoomsQuery } from '../../models/desk-query.model';
import { DeskService } from './desk-service';

describe('DeskService', () => {
  let desk: DeskService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    desk = TestBed.inject(DeskService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-08 AC-1: reads the list with its filters, the rooms and the free rooms @BKG-DESK-001', async () => {
    const list = TestBed.runInInjectionContext(() =>
      desk.readBookings(signal({ page: 0, size: 12, status: [BookingStatus.Requested] }))
    );
    const rooms = TestBed.runInInjectionContext(() => desk.readRooms());
    const roomsQuery = signal<DeskRoomsQuery | undefined>(undefined);
    TestBed.runInInjectionContext(() => desk.readRoomOptions(roomsQuery));
    const changeQuery = signal<DeskChangeQuery | undefined>(undefined);
    TestBed.runInInjectionContext(() => desk.readChangeOptions(changeQuery));
    TestBed.tick();
    const listed = http.expectOne(req => req.url === '/desk/bookings');
    expect(listed.request.params.getAll('status')).toEqual([BookingStatus.Requested]);
    listed.flush({ items: [DESK_BOOKING], total: 1, page: 0, size: 12 });
    http.expectOne('/desk/rooms').flush({ items: [] });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(list.value()?.total).toBe(1);
    expect(rooms.value()?.items).toEqual([]);
    const stay = { checkIn: '2027-03-10', checkOut: '2027-03-12', guests: 2 };
    roomsQuery.set({ hotelId: 'hotel-1', ...stay });
    changeQuery.set({ bookingId: 'booking-1', ...stay });
    TestBed.tick();
    const offers = http.expectOne(req => req.url === '/desk/room-options');
    expect(offers.request.params.get('hotelId')).toBe('hotel-1');
    offers.flush({ items: [] });
    const change = http.expectOne(req => req.url === '/desk/bookings/booking-1/room-options');
    expect(change.request.params.has('bookingId')).toBe(false);
    change.flush({ items: [] });
  });

  it('F-08 AC-3: sends each decision, the change and a new booking to its path @BKG-DESK-001', () => {
    const calls = [
      { send: () => desk.confirm('b-1'), method: 'POST', url: '/desk/bookings/b-1/confirm' },
      {
        send: () => desk.askForCall('b-1'),
        method: 'POST',
        url: '/desk/bookings/b-1/request-call',
      },
      {
        send: () => desk.reject('b-1', 'Ремонт'),
        method: 'POST',
        url: '/desk/bookings/b-1/reject',
      },
      { send: () => desk.cancel('b-1'), method: 'POST', url: '/desk/bookings/b-1/cancel' },
      { send: () => desk.read('b-1'), method: 'GET', url: '/desk/bookings/b-1' },
      {
        send: () =>
          desk.change('b-1', {
            roomId: 'r-1',
            checkIn: '2027-03-10',
            checkOut: '2027-03-12',
            guests: 1,
          }),
        method: 'PUT',
        url: '/desk/bookings/b-1',
      },
      {
        send: () =>
          desk.create({
            roomId: 'r-1',
            checkIn: '2027-03-10',
            checkOut: '2027-03-12',
            guests: 1,
            customerEmail: 'a@b.ua',
          }),
        method: 'POST',
        url: '/desk/bookings',
      },
    ];
    for (const call of calls) {
      call.send().subscribe();
      const request = http.expectOne(call.url);
      expect(request.request.method).toBe(call.method);
      request.flush(DESK_BOOKING);
    }
    desk.reject('b-2', 'Ремонт').subscribe();
    expect(http.expectOne('/desk/bookings/b-2/reject').request.body).toEqual({ reason: 'Ремонт' });
  });
});
