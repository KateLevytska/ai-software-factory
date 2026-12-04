import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus, DeskAction, GuestKind } from '@shared/api/generated/api-models';
import { DeskEndpoint } from '../../models/desk-endpoint.enum';
import { EMPTY_DESK_CRITERIA } from '../../models/desk-defaults.constants';
import type { DeskCriteria } from '../../models/desk.model';
import type { NewBookingRoomParams } from '../../models/new-booking.model';
import { buildDeskBooking } from '../../testing/build-desk-booking';
import type { StayRange } from '@shared/models/stay-range.model';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { DeskService } from './desk-service';

const BOOKING = buildDeskBooking({
  actions: [DeskAction.Confirm],
  guest: { kind: GuestKind.Customer, firstName: 'Олена', lastName: 'Іваненко', phone: null },
});

describe('DeskService', () => {
  let service: DeskService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DeskService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-29 AC-1: asks the list with the filter, the page counted from 0 and the product page size, and maps a card @BKG-DESK-001', async () => {
    const criteria = signal<DeskCriteria>({
      ...EMPTY_DESK_CRITERIA,
      stay: { checkIn: '2026-12-04', checkOut: '2026-12-06' },
      statuses: [BookingStatus.Requested, BookingStatus.NeedsCall],
      guest: 'Ол',
      page: 2,
    });
    const list = TestBed.runInInjectionContext(() => service.createBookingsResource(criteria));
    TestBed.tick();
    const req = http.expectOne(request => request.url === DeskEndpoint.Bookings);
    expect(req.request.params.get('from')).toBe('2026-12-04');
    expect(req.request.params.get('to')).toBe('2026-12-06');
    expect(req.request.params.getAll('status')).toEqual(['REQUESTED', 'NEEDS_CALL']);
    expect(req.request.params.get('guest')).toBe('Ол');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('size')).toBe(String(PRODUCT_CONFIG.domain.pages.desk));
    expect(req.request.params.has('bookingId')).toBe(false);
    req.flush({ items: [BOOKING], total: 25, page: 1, size: PRODUCT_CONFIG.domain.pages.desk });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(list.value()?.total).toBe(25);
    expect(list.value()?.pageCount).toBe(Math.ceil(25 / PRODUCT_CONFIG.domain.pages.desk));
    expect(list.value()?.items[0]).toMatchObject({
      id: 'b-1',
      stateText: 'Очікує підтвердження',
      guestKind: 'Клієнт',
      guestName: 'Олена Іваненко',
      phone: null,
      actions: [DeskAction.Confirm],
    });
  });

  it("F-29 AC-4: a booking's id asks that one booking and shows it as a list of one", async () => {
    const criteria = signal<DeskCriteria>({ ...EMPTY_DESK_CRITERIA, bookingId: 'b 1' });
    const list = TestBed.runInInjectionContext(() => service.createOpenedBookingResource(criteria));
    TestBed.tick();
    const req = http.expectOne('/desk/bookings/b%201');
    expect(req.request.method).toBe('GET');
    req.flush(BOOKING);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(list.value()?.items.map(item => item.id)).toEqual(['b-1']);
    expect(list.value()?.total).toBe(1);
  });

  it("F-29 AC-2: reads the receptionist's hotels and offers their rooms under the hotel's name when there are several", async () => {
    const hotels = TestBed.runInInjectionContext(() => service.createHotelsResource());
    TestBed.tick();
    const req = http.expectOne(DeskEndpoint.Hotels);
    req.flush({
      items: [
        { id: 'h-1', name: 'A', timeZone: 'UTC', rooms: [{ id: 'r-1', name: '101' }] },
        { id: 'h-2', name: 'B', timeZone: 'UTC', rooms: [{ id: 'r-2', name: '201' }] },
      ],
    });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(hotels.value()?.hotelOptions).toEqual([
      { value: 'h-1', label: 'A', timeZone: 'UTC' },
      { value: 'h-2', label: 'B', timeZone: 'UTC' },
    ]);
    expect(hotels.value()?.roomOptions.map(room => [room.value, room.hotelId, room.group])).toEqual(
      [
        ['r-1', 'h-1', 'A'],
        ['r-2', 'h-2', 'B'],
      ]
    );
  });

  it('F-30 AC-2: confirming and asking for a call POST to the booking without a body and answer its new card @BKG-LC-001', () => {
    const cards: string[] = [];
    service.answer('b-1', DeskAction.Confirm, null).subscribe(card => cards.push(card.stateText));
    const confirm = http.expectOne('/desk/bookings/b-1/confirm');
    expect(confirm.request.method).toBe('POST');
    expect(confirm.request.body).toBeNull();
    confirm.flush(buildDeskBooking({ status: BookingStatus.Confirmed, actions: [] }));

    service.answer('b-1', DeskAction.RequestCall, null).subscribe();
    http.expectOne('/desk/bookings/b-1/request-call').flush(BOOKING);

    expect(cards).toEqual(['Підтверджено']);
  });

  it('F-30 AC-3: a rejection POSTs its reason, trimmed @BKG-LC-001', () => {
    service.answer('b-1', DeskAction.Reject, '  Немає номерів ').subscribe();

    const request = http.expectOne('/desk/bookings/b-1/reject');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ reason: 'Немає номерів' });
    request.flush(buildDeskBooking({ status: BookingStatus.Rejected, actions: [] }));
  });

  it('F-31 AC-4: a cancellation POSTs to the booking without a body and answers the cancelled card @BKG-LC-002', () => {
    const cards: string[] = [];
    service.answer('b-1', DeskAction.Cancel, null).subscribe(card => cards.push(card.stateText));

    const request = http.expectOne('/desk/bookings/b-1/cancel');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush(buildDeskBooking({ status: BookingStatus.Cancelled, actions: [] }));
    expect(cards).toEqual(['Скасовано']);
  });

  it('F-31 AC-2: reads the booking as its change form opens it: the change is possible while the API offers it @BKG-LC-002', async () => {
    const bookingId = signal('b-1');
    const start = TestBed.runInInjectionContext(() => service.createChangeStartResource(bookingId));
    TestBed.tick();
    http
      .expectOne('/desk/bookings/b-1')
      .flush(buildDeskBooking({ status: BookingStatus.Confirmed, actions: [DeskAction.Change] }));
    await TestBed.inject(ApplicationRef).whenStable();

    expect(start.value()?.canChange).toBe(true);
    expect(start.value()?.room).toEqual({ id: 'r-1', name: 'Стандарт 101' });
  });

  it('F-31 AC-2: asks the rooms of the booking’s own hotel for the stay, idle until there is one @BKG-INV-001', async () => {
    const bookingId = signal('b-1');
    const params = signal<{ stay: StayRange; guests: number } | undefined>(undefined);
    const rooms = TestBed.runInInjectionContext(() =>
      service.createRoomsResource(bookingId, params)
    );
    TestBed.tick();
    http.expectNone(request => request.url.endsWith('/available-rooms'));

    params.set({ stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' }, guests: 2 });
    TestBed.tick();
    const request = http.expectOne(
      candidate => candidate.url === '/desk/bookings/b-1/available-rooms'
    );
    expect(request.request.params.get('checkIn')).toBe('2026-12-10');
    expect(request.request.params.get('checkOut')).toBe('2026-12-13');
    expect(request.request.params.get('guests')).toBe('2');
    request.flush(buildRoomPage([buildRoomOffer()]));
    await TestBed.inject(ApplicationRef).whenStable();
    expect(rooms.value()?.items.map(offer => offer.id)).toEqual(['r-1']);
  });

  it('F-31 AC-2: the change PUTs the room, dates and guests to the booking and answers its card with the same state @BKG-LC-001 @BKG-DESK-001', () => {
    const cards: string[] = [];
    const body = { roomId: 'r-2', checkIn: '2026-12-10', checkOut: '2026-12-13', guests: 2 };
    service.change('b-1', body).subscribe(card => cards.push(card.stateText));

    const request = http.expectOne('/desk/bookings/b-1');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(body);
    request.flush(
      buildDeskBooking({ status: BookingStatus.Confirmed, actions: [DeskAction.Change] })
    );
    expect(cards).toEqual(['Підтверджено']);
  });

  it('F-32 AC-3: asks the rooms free in the hotel for the stay and the guests, and only once they are known @BKG-INV-001', async () => {
    const params = signal<NewBookingRoomParams | undefined>(undefined);
    const rooms = TestBed.runInInjectionContext(() => service.createFreeRoomsResource(params));
    TestBed.tick();
    http.expectNone(request => request.url.endsWith('/rooms'));

    params.set({
      hotelId: 'h-1',
      stay: { checkIn: '2026-12-20', checkOut: '2026-12-22' },
      guests: 2,
    });
    TestBed.tick();
    const request = http.expectOne(candidate => candidate.url === '/hotels/h-1/rooms');
    expect(request.request.params.get('checkIn')).toBe('2026-12-20');
    expect(request.request.params.get('checkOut')).toBe('2026-12-22');
    expect(request.request.params.get('guests')).toBe('2');
    request.flush(buildRoomPage([buildRoomOffer({ id: 'r-3' })]));
    await TestBed.inject(ApplicationRef).whenStable();
    expect(rooms.value()?.items.map(offer => offer.id)).toEqual(['r-3']);
  });

  it('F-32 AC-1: the booking POSTs to the desk with the room, the stay, the guests and the guest, and answers its card @BKG-DESK-001', () => {
    const cards: string[] = [];
    const body = {
      roomId: 'r-1',
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      guests: 2,
      email: 'olena@mail.com',
    };
    service.create(body).subscribe(card => cards.push(card.stateText));

    const request = http.expectOne('/desk/bookings');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush(buildDeskBooking({ status: BookingStatus.Confirmed, actions: [] }), {
      status: 201,
      statusText: 'Created',
    });
    expect(cards).toEqual(['Підтверджено']);
  });
});
