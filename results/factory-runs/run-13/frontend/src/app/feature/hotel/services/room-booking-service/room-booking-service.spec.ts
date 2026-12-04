import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RuleId } from '@core/config/rule-id.enum';
import { Role, type Profile } from '@shared/api/generated/api-models';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';
import { BookingStep } from '../../models/booking-step.enum';
import { ROOM_BOOKING_TEXT } from '../../models/room-booking.constants';
import type { RoomSelection } from '../../models/rooms.model';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { RoomBookingService } from './room-booking-service';

const [ROOM] = toRoomOffers(
  buildRoomPage([buildRoomOffer()]),
  PRODUCT_CONFIG.identity.locale
).items;
const SELECTION: RoomSelection = {
  room: ROOM!,
  stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
  guests: 2,
};
const PHONE = '+380501234567';
const RETURN_URL = '/hotels/h-1?checkIn=2026-12-10&checkOut=2026-12-13&guests=2';

function buildProfile(phone: string | null): Profile {
  return {
    id: 'u-1',
    role: Role.Customer,
    firstName: 'Олена',
    lastName: 'Коваль',
    email: 'olena@mail.com',
    emailConfirmed: true,
    phone,
  };
}

describe('RoomBookingService', () => {
  let service: RoomBookingService;
  let http: HttpTestingController;

  const isBooking = (request: { url: string }): boolean => request.url === BookingEndpoint.List;

  /** Signs a person in (or nobody), opens the room and lets the profile read of a customer run. */
  async function openRoom(role: Role | null, phone: string | null = null): Promise<void> {
    if (role) TestBed.inject(SessionService).start(buildSession({}, role));
    service.choose(SELECTION);
    TestBed.tick();
    http.match('/me').forEach(request => request.flush(buildProfile(phone)));
    await TestBed.inject(ApplicationRef).whenStable();
  }

  beforeEach(() => {
    clearStoredSession();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        RoomBookingService,
      ],
    });
    service = TestBed.inject(RoomBookingService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    clearStoredSession();
  });

  it('F-22 AC-2: a visitor who presses «Забронювати» is asked to sign in, with the page to come back to, and nothing is sent @BKG-AUTH-001', async () => {
    await openRoom(null);
    service.book(RETURN_URL);

    expect(service.step()).toBe(BookingStep.SignIn);
    expect(service.returnQuery()).toEqual({ returnUrl: RETURN_URL });
    http.expectNone(isBooking);
  });

  it('F-22 AC-5: a receptionist and an admin are not offered the booking: they see the room only @BKG-AUTH-001', async () => {
    for (const role of [Role.Receptionist, Role.Admin]) {
      clearStoredSession();
      TestBed.inject(SessionService).start(buildSession({}, role));
      service.choose(SELECTION);
      expect(service.canBook()).toBe(false);
      expect(service.step()).toBe(BookingStep.Details);
    }
    http.expectNone('/me');
  });

  it('F-22 AC-3: a customer whose account has a phone books at once, without the phone, and the booking waits for the hotel @BKG-LC-001', async () => {
    await openRoom(Role.Customer, PHONE);
    service.book(RETURN_URL);

    const request = http.expectOne(isBooking);
    expect((request.request.body as { phone?: string }).phone).toBeUndefined();
    request.flush({});
    expect(service.step()).toBe(BookingStep.Booked);
  });

  it('F-22 AC-3: a customer without a phone is asked for it first, sends it with the booking and is not asked again', async () => {
    await openRoom(Role.Customer, null);
    service.book(RETURN_URL);
    expect(service.step()).toBe(BookingStep.Phone);
    http.expectNone(isBooking);

    service.bookWithPhone(PHONE);
    const request = http.expectOne(isBooking);
    expect((request.request.body as { phone?: string }).phone).toBe(PHONE);
    request.flush({});
    expect(service.step()).toBe(BookingStep.Booked);

    service.choose(SELECTION);
    service.book(RETURN_URL);
    const next = http.expectOne(isBooking);
    expect((next.request.body as { phone?: string }).phone).toBeUndefined();
    next.flush({});
  });

  it('F-22 AC-4: a room taken meanwhile says so and nothing else @BKG-INV-001', async () => {
    await openRoom(Role.Customer, PHONE);
    service.book(RETURN_URL);
    http.expectOne(isBooking).flush({ status: 409 }, { status: 409, statusText: 'Conflict' });

    expect(service.step()).toBe(BookingStep.Taken);
  });

  it('F-22 AC-4: a 422 at the phone brings the phone question back with its error in the app’s words', async () => {
    await openRoom(Role.Customer, null);
    service.bookWithPhone(PHONE);
    http
      .expectOne(isBooking)
      .flush(
        { status: 422, errors: [{ field: 'phone', message: 'must match pattern' }] },
        { status: 422, statusText: 'Unprocessable' }
      );

    expect(service.step()).toBe(BookingStep.Phone);
    expect(service.phoneRefusals().phone?.sentValue).toBe(PHONE);
    expect(service.phoneRefusals().phone?.error.message).toBe(
      ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]
    );
  });

  it('F-22 AC-4: a party above the room’s capacity is refused with the rule and the field, and the words are the app’s, not the server’s @BKG-INV-002', async () => {
    await openRoom(Role.Customer, PHONE);
    service.book(RETURN_URL);
    http.expectOne(isBooking).flush(
      {
        status: 422,
        rule: RuleId.BkgInv002,
        detail: 'capacity',
        errors: [{ field: 'guests', message: 'must be at most 2' }],
      },
      { status: 422, statusText: 'Unprocessable' }
    );

    expect(service.step()).toBe(BookingStep.Refused);
    expect(service.failure()).toBe(ROOM_BOOKING_TEXT.guestsFailedHint);
    expect(service.failure()).not.toContain('capacity');
  });

  it('F-22 AC-4: dates outside the booking window are refused with the rule and the fields, and the text names the product’s limits @BKG-INV-003', async () => {
    await openRoom(Role.Customer, PHONE);
    service.book(RETURN_URL);
    http.expectOne(isBooking).flush(
      {
        status: 422,
        rule: RuleId.BkgInv003,
        detail: 'window',
        errors: [
          { field: 'checkIn', message: 'too late' },
          { field: 'checkOut', message: 'too late' },
        ],
      },
      { status: 422, statusText: 'Unprocessable' }
    );

    expect(service.step()).toBe(BookingStep.Refused);
    expect(service.failure()).toBe(ROOM_BOOKING_TEXT.datesFailedHint);
    expect(service.failure()).toContain(`${PRODUCT_CONFIG.domain.stay.maxNights}`);
  });

  it('F-22 AC-4: a 422 that names no rule says the search does not fit and is not offered again', async () => {
    await openRoom(Role.Customer, PHONE);
    service.book(RETURN_URL);
    http
      .expectOne(isBooking)
      .flush(
        { status: 422, errors: [{ field: 'guests', message: 'invalid' }] },
        { status: 422, statusText: 'Unprocessable' }
      );

    expect(service.step()).toBe(BookingStep.Refused);
    expect(service.failure()).toBe(ROOM_BOOKING_TEXT.refusedHint);
  });

  it('F-22 AC-4: a server error says nothing was booked and the same booking may be sent again', async () => {
    await openRoom(Role.Customer, PHONE);
    service.book(RETURN_URL);
    http.expectOne(isBooking).flush({}, { status: 500, statusText: 'Server Error' });

    expect(service.step()).toBe(BookingStep.Failed);
    expect(service.failure()).toBe(ROOM_BOOKING_TEXT.failedHint);

    service.retry();
    http.expectOne(isBooking).flush({}, { status: 201, statusText: 'Created' });
    expect(service.step()).toBe(BookingStep.Booked);
  });

  it('F-22 AC-4: the page is told to search the rooms again when one was taken or has just been booked, not after a failure @BKG-INV-001', async () => {
    let reloads = 0;
    service.onRoomsOutdated(() => reloads++);
    await openRoom(Role.Customer, PHONE);

    service.book(RETURN_URL);
    http.expectOne(isBooking).flush({}, { status: 500, statusText: 'Server Error' });
    expect(reloads).toBe(0);

    service.retry();
    http.expectOne(isBooking).flush({ status: 409 }, { status: 409, statusText: 'Conflict' });
    expect(reloads).toBe(1);

    service.retry();
    http.expectOne(isBooking).flush({}, { status: 201, statusText: 'Created' });
    expect(reloads).toBe(2);
  });

  it('F-22 AC-5: a second press while the request runs sends nothing @BKG-INV-001', async () => {
    await openRoom(Role.Customer, PHONE);
    service.book(RETURN_URL);
    service.book(RETURN_URL);

    expect(service.request.busy()).toBe(true);
    http.expectOne(isBooking).flush({});
  });

  it('F-22 AC-1: closing never books, and «Назад» returns from the phone question to the room', async () => {
    await openRoom(Role.Customer, null);
    service.book(RETURN_URL);
    service.returnToRoom();
    expect(service.step()).toBe(BookingStep.Room);

    service.close();
    expect(service.isOpen()).toBe(false);
    http.expectNone(isBooking);
  });
});
