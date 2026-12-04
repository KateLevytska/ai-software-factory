import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RuleId } from '@core/config/rule-id.enum';
import { Role, type Profile } from '@shared/api/generated/api-models';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { formatPrice } from '@shared/utils/format-price.util';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { HotelPage } from './hotel-page';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';
import { ROOM_BOOKING_TEXT } from './models/room-booking.constants';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { buildHotelDetails } from './testing/build-hotel-details';

const MS_PER_DAY = 86_400_000;
const findDay = (days: number): string => toIsoDate(new Date(Date.now() + days * MS_PER_DAY));
const QUERY = `?checkIn=${findDay(3)}&checkOut=${findDay(6)}&guests=2`;
const PHONE = '+380501234567';
const ROOM_NAME = 'Номер із видом на ліс';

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

describe('HotelPage booking', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;

  const isHotel = (request: { url: string }): boolean => request.url === '/hotels/h-1';
  const isRooms = (request: { url: string }): boolean => request.url === '/hotels/h-1/rooms';
  const isBooking = (request: { url: string }): boolean => request.url === BookingEndpoint.List;
  const readDialog = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');
  const findDialogButton = (name: string): HTMLElement | undefined =>
    [...(readDialog()?.querySelectorAll<HTMLElement>('button, a') ?? [])].find(
      button => button.textContent?.trim() === name
    );

  const waitUntilSettled = async (): Promise<void> => {
    for (let round = 0; round < 2; round++) {
      TestBed.tick();
      await new Promise(resolve => setTimeout(resolve));
      harness.detectChanges();
    }
  };

  /** Opens the hotel with one free room, signed in as `role` (nobody for a visitor), and opens the room's dialog. */
  async function openRoomDialog(role: Role | null, phone: string | null = PHONE): Promise<void> {
    if (role) TestBed.inject(SessionService).start(buildSession({}, role));
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/hotels/h-1${QUERY}`, HotelPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.expectOne(isHotel).flush(buildHotelDetails());
    await waitUntilSettled();
    http.expectOne(isRooms).flush(buildRoomPage([buildRoomOffer({ name: ROOM_NAME })]));
    await waitUntilSettled();
    (element.querySelector('ht-room-card button') as HTMLButtonElement).click();
    await waitUntilSettled();
    http.match('/me').forEach(request => request.flush(buildProfile(phone)));
    await waitUntilSettled();
  }

  /** A fresh module for each person: signed out, with the page's routes and a fake API. */
  async function configure(): Promise<void> {
    clearStoredSession();
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        provideRouter(
          [{ path: 'hotels/:hotelId', component: HotelPage }],
          withComponentInputBinding()
        ),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  }

  beforeEach(configure);

  afterEach(() => {
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
    http.match(isRooms).forEach(request => request.flush(buildRoomPage([])));
    http.verify();
    clearStoredSession();
  });

  it('F-22 AC-1: a room’s card opens its dialog with the room, the stay and its price, and «Забронювати» @BKG-RES-001', async () => {
    await openRoomDialog(null);

    expect(readDialog()?.querySelector('h2')?.textContent).toBe(ROOM_NAME);
    const text = readDialog()?.textContent ?? '';
    const { locale, currency } = PRODUCT_CONFIG.identity;
    for (const part of [
      'Двомісний',
      'Заїзд',
      'Гості',
      'Разом за 3 ночі',
      formatPrice(3200, currency, locale),
      formatPrice(9600, currency, locale),
    ])
      expect(text).toContain(part);
    expect(findDialogButton(ROOM_BOOKING_TEXT.book)).toBeDefined();
  });

  it('F-22 AC-2: a visitor who books is asked to sign in, and sign-in and registration lead back to this hotel with its stay and guests @BKG-AUTH-001', async () => {
    await openRoomDialog(null);
    findDialogButton(ROOM_BOOKING_TEXT.book)?.click();
    await waitUntilSettled();

    http.expectNone(isBooking);
    expect(readDialog()?.querySelector('h2')?.textContent).toBe(ROOM_BOOKING_TEXT.signInTitle);
    for (const name of [ROOM_BOOKING_TEXT.signIn, ROOM_BOOKING_TEXT.register]) {
      const href = decodeURIComponent(findDialogButton(name)?.getAttribute('href') ?? '');
      expect(href).toContain(
        `returnUrl=/hotels/h-1?checkIn=${findDay(3)}&checkOut=${findDay(6)}&guests=2`
      );
    }
    expect(findDialogButton(ROOM_BOOKING_TEXT.home)?.getAttribute('href')).toBe('/');
  });

  it('F-22 AC-3: a customer with a phone books at once with the stay and guests and sees that the booking waits for the hotel @BKG-LC-001', async () => {
    await openRoomDialog(Role.Customer);
    findDialogButton(ROOM_BOOKING_TEXT.book)?.click();

    const request = http.expectOne(isBooking);
    expect(request.request.body).toEqual({
      roomId: 'r-1',
      checkIn: findDay(3),
      checkOut: findDay(6),
      guests: 2,
    });
    request.flush({}, { status: 201, statusText: 'Created' });
    await waitUntilSettled();

    expect(readDialog()?.textContent).toContain(ROOM_BOOKING_TEXT.bookedAlert);
    expect(http.match(isRooms)).toHaveLength(1);
  });

  it('F-22 AC-3: a customer without a phone is asked for it and the booking goes with the phone', async () => {
    await openRoomDialog(Role.Customer, null);
    findDialogButton(ROOM_BOOKING_TEXT.book)?.click();
    await waitUntilSettled();
    expect(readDialog()?.querySelector('h2')?.textContent).toBe(ROOM_BOOKING_TEXT.phoneTitle);
    http.expectNone(isBooking);

    const field = readDialog()?.querySelector('input[type="tel"]') as HTMLInputElement;
    field.value = PHONE;
    field.dispatchEvent(new Event('input'));
    await waitUntilSettled();
    findDialogButton(ROOM_BOOKING_TEXT.book)?.click();

    const request = http.expectOne(isBooking);
    expect((request.request.body as { phone: string }).phone).toBe(PHONE);
    request.flush({}, { status: 201, statusText: 'Created' });
    await waitUntilSettled();
    expect(readDialog()?.textContent).toContain(ROOM_BOOKING_TEXT.bookedAlert);
  });

  it('F-22 AC-4: a 422 of the API at the phone shows «Телефон у форматі +380XXXXXXXXX» under the field, marked invalid, and the action stays off until the phone changes', async () => {
    await openRoomDialog(Role.Customer, null);
    findDialogButton(ROOM_BOOKING_TEXT.book)?.click();
    await waitUntilSettled();
    const field = readDialog()?.querySelector('input[type="tel"]') as HTMLInputElement;
    field.value = PHONE;
    field.dispatchEvent(new Event('input'));
    await waitUntilSettled();
    findDialogButton(ROOM_BOOKING_TEXT.book)?.click();
    http
      .expectOne(isBooking)
      .flush(
        { status: 422, errors: [{ field: 'phone', message: 'must match pattern' }] },
        { status: 422, statusText: 'Unprocessable' }
      );
    await waitUntilSettled();

    expect(readDialog()?.querySelector('h2')?.textContent).toBe(ROOM_BOOKING_TEXT.phoneTitle);
    expect(readDialog()?.textContent).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]);
    expect(readDialog()?.textContent).not.toContain('must match pattern');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect((findDialogButton(ROOM_BOOKING_TEXT.book) as HTMLButtonElement).disabled).toBe(true);

    field.value = '+380671234567';
    field.dispatchEvent(new Event('input'));
    await waitUntilSettled();
    expect((findDialogButton(ROOM_BOOKING_TEXT.book) as HTMLButtonElement).disabled).toBe(false);
  });

  it('F-22 AC-4: a 422 for the guests says it in the app’s words and offers only «Закрити», so the refused request is not sent again @BKG-INV-002', async () => {
    await openRoomDialog(Role.Customer);
    findDialogButton(ROOM_BOOKING_TEXT.book)?.click();
    http.expectOne(isBooking).flush(
      {
        status: 422,
        rule: RuleId.BkgInv002,
        detail: 'capacity',
        errors: [{ field: 'guests', message: 'must be at most 2' }],
      },
      { status: 422, statusText: 'Unprocessable' }
    );
    await waitUntilSettled();

    expect(readDialog()?.textContent).toContain(ROOM_BOOKING_TEXT.guestsFailedHint);
    expect(readDialog()?.textContent).not.toContain('capacity');
    expect(findDialogButton(ROOM_BOOKING_TEXT.retry)).toBeUndefined();
    expect(findDialogButton(ROOM_BOOKING_TEXT.close)).toBeDefined();
    http.expectNone(isBooking);
  });

  it('F-22 AC-4: a room taken meanwhile is named in the message and the rooms are searched again @BKG-INV-001', async () => {
    await openRoomDialog(Role.Customer);
    findDialogButton(ROOM_BOOKING_TEXT.book)?.click();
    http.expectOne(isBooking).flush({ status: 409 }, { status: 409, statusText: 'Conflict' });
    await waitUntilSettled();

    expect(readDialog()?.textContent).toContain(`«${ROOM_NAME}»`);
    expect(http.match(isRooms)).toHaveLength(1);
  });

  it('F-22 AC-5: a second press while the request runs sends nothing @BKG-INV-001', async () => {
    await openRoomDialog(Role.Customer);
    const book = findDialogButton(ROOM_BOOKING_TEXT.book) as HTMLButtonElement;
    book.click();
    await waitUntilSettled();
    (findDialogButton(ROOM_BOOKING_TEXT.book) as HTMLButtonElement).click();

    expect(findDialogButton(ROOM_BOOKING_TEXT.book)?.getAttribute('aria-busy')).toBe('true');
    http.expectOne(isBooking).flush({}, { status: 201, statusText: 'Created' });
  });

  it('F-22 AC-5: a receptionist and an admin see «Докладніше» and a dialog with no booking action @BKG-AUTH-001', async () => {
    for (const role of [Role.Receptionist, Role.Admin]) {
      document.body
        .querySelectorAll('[role="dialog"]')
        .forEach(node => node.parentElement?.remove());
      TestBed.resetTestingModule();
      await configure();
      await openRoomDialog(role);

      const card = element.querySelector('ht-room-card button');
      expect(card?.textContent?.trim()).toBe(ROOM_BOOKING_TEXT.details);
      expect(findDialogButton(ROOM_BOOKING_TEXT.book)).toBeUndefined();
      expect(findDialogButton(ROOM_BOOKING_TEXT.close)).toBeDefined();
      http.expectNone(isBooking);
      http.match(isRooms).forEach(request => request.flush(buildRoomPage([])));
    }
  });
});
