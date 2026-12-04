import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ListView } from '@shared/models/list-view.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { NEW_BOOKING_TEXT } from '../../models/new-booking.constants';
import type { NewBookingSubmit } from '../../models/new-booking.model';
import { buildDeskBooking } from '../../testing/build-desk-booking';
import { NewBookingState } from './new-booking-state';

class FakeToast {
  readonly successes: { summary: string; detail?: string }[] = [];
  showSuccess(summary: string, options: { detail?: string } = {}): void {
    this.successes.push({ summary, ...options });
  }
  showError(): void {
    return;
  }
}

const PARAMS = {
  hotelId: 'h-1',
  stay: { checkIn: '2026-12-20', checkOut: '2026-12-22' },
  guests: 2,
};
const SUBMIT: NewBookingSubmit = {
  request: {
    roomId: 'r-1',
    checkIn: '2026-12-20',
    checkOut: '2026-12-22',
    guests: 2,
    email: 'a@b.ua',
  },
  roomName: 'Стандарт 101',
};
const isRooms = (request: { url: string }): boolean => request.url === '/hotels/h-1/rooms';
const isCreate = (request: { url: string; method: string }): boolean =>
  request.url === '/desk/bookings' && request.method === 'POST';
const buildProblem = (status: number, errors?: unknown[]) => ({
  type: 'about:blank',
  title: 'Problem',
  status,
  detail: 'English detail',
  ...(errors ? { errors } : {}),
});

describe('NewBookingState', () => {
  let http: HttpTestingController;
  let toast: FakeToast;
  let created: number;
  let state: NewBookingState;
  const waitUntilSettled = () => TestBed.inject(ApplicationRef).whenStable();

  beforeEach(() => {
    toast = new FakeToast();
    created = 0;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        { provide: ToastService, useValue: toast },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    state = TestBed.runInInjectionContext(() => new NewBookingState(() => created++));
  });

  afterEach(() => http.verify());

  it('F-32 AC-1: opens and closes; closing forgets what was asked and sends nothing', () => {
    state.open();
    expect(state.isOpen()).toBe(true);
    state.searchRooms(PARAMS);
    state.close();
    TestBed.tick();
    expect(state.isOpen()).toBe(false);
    expect(state.roomsView()).toBeNull();
    http.expectNone(() => true);
  });

  it('F-32 AC-3: asks the rooms only once asked, and lists those the API answers @BKG-INV-001', async () => {
    TestBed.tick();
    http.expectNone(() => true);
    expect(state.roomsView()).toBeNull();

    state.searchRooms(PARAMS);
    TestBed.tick();
    expect(state.roomsView()).toBe(ListView.Loading);
    const request = http.expectOne(isRooms);
    expect(request.request.params.get('guests')).toBe('2');
    request.flush(buildRoomPage([buildRoomOffer({ id: 'r-9' })]));
    await waitUntilSettled();
    expect(state.roomsView()).toBe(ListView.Loaded);
    expect(state.offers().map(offer => offer.id)).toEqual(['r-9']);
  });

  it('F-32 AC-3: no free room is its own state, not a failure @BKG-INV-002', async () => {
    state.searchRooms(PARAMS);
    TestBed.tick();
    http.expectOne(isRooms).flush(buildRoomPage([]));
    await waitUntilSettled();
    expect(state.roomsView()).toBe(ListView.Empty);
  });

  it('F-32 AC-1: a created booking closes the dialog, says so in a toast and has the list read again @BKG-DESK-001', () => {
    state.open();
    state.send(SUBMIT);
    expect(state.busy()).toBe(true);
    http.expectOne(isCreate).flush(buildDeskBooking(), { status: 201, statusText: 'Created' });

    expect(state.isOpen()).toBe(false);
    expect(created).toBe(1);
    expect(toast.successes).toEqual([
      {
        summary: NEW_BOOKING_TEXT.createdTitle,
        detail: NEW_BOOKING_TEXT.created('Олена Іваненко'),
      },
    ]);
  });

  it('F-32 AC-1: a second press while the request runs sends nothing @BKG-DESK-001', () => {
    state.send(SUBMIT);
    state.send(SUBMIT);
    http.expectOne(isCreate).flush(buildDeskBooking());
  });

  it('F-32 AC-3: a room taken meanwhile (409) names the room, keeps the dialog and reads the rooms again @BKG-INV-001', async () => {
    state.open();
    state.searchRooms(PARAMS);
    TestBed.tick();
    http.expectOne(isRooms).flush(buildRoomPage([buildRoomOffer()]));
    await waitUntilSettled();

    state.send(SUBMIT);
    http.expectOne(isCreate).flush(buildProblem(409), { status: 409, statusText: 'Conflict' });
    TestBed.tick();

    expect(state.takenRoom()).toBe('Стандарт 101');
    expect(state.failure()).toBeNull();
    expect(state.isOpen()).toBe(true);
    expect(created).toBe(0);
    http.expectOne(isRooms).flush(buildRoomPage([]));
    await waitUntilSettled();
    state.searchRooms({ ...PARAMS, guests: 3 });
    expect(state.takenRoom()).toBeNull();
    TestBed.tick();
    http.expectOne(isRooms).flush(buildRoomPage([]));
  });

  it('F-32 AC-2: a field the server refused stays at the field, with no message of its own @BKG-DESK-001', () => {
    state.send(SUBMIT);
    http
      .expectOne(isCreate)
      .flush(buildProblem(422, [{ field: 'email', message: 'no such customer' }]), {
        status: 422,
        statusText: 'Unprocessable',
      });
    expect(state.fieldErrors()).toEqual({ email: 'no such customer' });
    expect(state.failure()).toBeNull();
    expect(state.sent()).toEqual(SUBMIT.request);
  });

  it("F-32 AC-1: another failure is said in the app's words, never the server's @BKG-DESK-001", () => {
    state.send(SUBMIT);
    http.expectOne(isCreate).flush(buildProblem(500), { status: 500, statusText: 'Server Error' });
    expect(state.failure()).toBe(NEW_BOOKING_TEXT.failed);
    expect(state.isOpen()).toBe(false);
  });

  it('F-32 AC-3: a failed creation is forgotten once other rooms are asked, so it does not hide their answer', async () => {
    state.send(SUBMIT);
    http.expectOne(isCreate).flush(buildProblem(500), { status: 500, statusText: 'Server Error' });
    expect(state.failure()).toBe(NEW_BOOKING_TEXT.failed);

    state.searchRooms(PARAMS);
    TestBed.tick();
    expect(state.failure()).toBeNull();
    http.expectOne(isRooms).flush(buildRoomPage([]));
    await waitUntilSettled();
    expect(state.roomsView()).toBe(ListView.Empty);
  });

  it('F-32 AC-4: a room of a hotel that is not theirs (403) says so @BKG-DESK-001', () => {
    state.send(SUBMIT);
    http.expectOne(isCreate).flush(buildProblem(403), { status: 403, statusText: 'Forbidden' });
    expect(state.failure()).toBe(NEW_BOOKING_TEXT.otherHotel);
  });
});
