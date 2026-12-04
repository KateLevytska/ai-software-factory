import { expect, type Locator, type Page } from '@playwright/test';
import type { Stay } from '../support/dates.ts';
import { AccountRole, readSession, type TestUser } from '../support/accounts.ts';
import type { BookableRoom, BookingView } from '../support/bookings.ts';
import { buildPhone } from '../support/free-rooms.ts';
import { setViewport } from '../support/viewports.ts';
import {
  BookingDialogState,
  buildHotelPath,
  ROOM_GUESTS,
  waitForBookingResponse,
} from '../support/room-booking.ts';
import { BOOKING_TEXT } from '../support/room-booking-texts.ts';
import { HeaderPage, type HeaderVisit } from './header.page.ts';

/** The hotel page's rooms and the dialog over it: the room's details, the sign-in question, the phone question and the result. */
export class RoomBookingPage {
  readonly dialog: Locator;
  readonly bookInDialog: Locator;
  readonly close: Locator;
  readonly signInLink: Locator;
  readonly registerLink: Locator;
  readonly homeLink: Locator;
  readonly phone: Locator;
  readonly phoneError: Locator;
  readonly back: Locator;
  readonly booked: Locator;
  readonly myBookings: Locator;
  readonly found: Locator;
  readonly dates: Locator;
  readonly guests: Locator;

  constructor(private readonly page: Page) {
    this.dialog = page.getByRole('dialog');
    this.bookInDialog = this.dialog.getByRole('button', { name: BOOKING_TEXT.book, exact: true });
    this.close = this.dialog.getByRole('button', { name: BOOKING_TEXT.close });
    this.signInLink = this.dialog.getByRole('link', { name: BOOKING_TEXT.signIn });
    this.registerLink = this.dialog.getByRole('link', { name: BOOKING_TEXT.register });
    this.homeLink = this.dialog.getByRole('link', { name: BOOKING_TEXT.home });
    this.phone = this.dialog.getByRole('textbox', { name: BOOKING_TEXT.phone });
    this.phoneError = this.dialog.getByRole('alert').filter({ hasText: BOOKING_TEXT.phoneFormat });
    this.back = this.dialog.getByRole('button', { name: BOOKING_TEXT.back });
    this.booked = this.dialog.getByRole('status').filter({ hasText: BOOKING_TEXT.waiting });
    this.myBookings = this.dialog.getByRole('link', { name: BOOKING_TEXT.myBookings });
    this.found = page.getByRole('status').filter({ hasText: /Знайдено\s\d/ });
    this.dates = page.getByRole('textbox', { name: 'Заїзд — виїзд' });
    this.guests = page.getByRole('group', { name: BOOKING_TEXT.guests });
  }

  /** A new customer, with a phone in the account when `phone` is given, signed in through the sign-in page; returns them with the token of their own session. */
  async signInAsCustomer(
    visit: HeaderVisit,
    phone?: string
  ): Promise<{ user: TestUser; token: string }> {
    const user = await new HeaderPage(this.page).signInAs(visit, {
      role: AccountRole.Customer,
      phone,
    });
    return { user, token: readSession(user).accessToken };
  }

  /** Opens the hotel with the stay and the room's dialog over it (the guests are the room's capacity). */
  async openRoomDialog(
    target: BookableRoom,
    stay: Stay,
    word: string = BOOKING_TEXT.book
  ): Promise<void> {
    await this.open(target.hotel.id, stay, ROOM_GUESTS);
    await this.openRoom(target.room.name, word);
  }

  /** A visitor presses «Забронювати» in the room's dialog and waits for the sign-in question. */
  async openSignInQuestion(target: BookableRoom, stay: Stay): Promise<void> {
    await this.openRoomDialog(target, stay);
    await this.bookInDialog.click();
    await expect(this.signInLink).toBeVisible();
  }

  /** A new customer with no phone in the account presses «Забронювати» and waits for the phone question; returns the token of their session. */
  async openPhoneQuestion(visit: HeaderVisit, target: BookableRoom, stay: Stay): Promise<string> {
    const { token } = await this.signInAsCustomer(visit);
    await this.openRoomDialog(target, stay);
    await this.bookInDialog.click();
    await expect(this.phone).toBeVisible();
    return token;
  }

  /** A new customer with a phone presses «Забронювати» once; returns the booking the API answered with, what the page sent and the token of their session. */
  async bookAsCustomer(
    visit: HeaderVisit,
    target: BookableRoom,
    stay: Stay
  ): Promise<{ token: string; booking: BookingView; sent: Record<string, unknown> }> {
    const { token } = await this.signInAsCustomer(visit, buildPhone());
    await this.openRoomDialog(target, stay);
    const answered = waitForBookingResponse(this.page);
    await this.bookInDialog.click();
    const response = await answered;
    return {
      token,
      booking: (await response.json()) as BookingView,
      sent: response.request().postDataJSON() as Record<string, unknown>,
    };
  }

  /** Opens the hotel and leads the person (a visitor, or a new customer with or without a phone) to the dialog in `state`, and waits for what only that state shows. */
  async openDialogInState(
    state: BookingDialogState,
    visit: HeaderVisit,
    target: { room: BookableRoom; stay: Stay; guests: number; width?: number }
  ): Promise<void> {
    const asCustomer = state === BookingDialogState.Phone || state === BookingDialogState.Booked;
    if (asCustomer)
      await this.signInAsCustomer(
        visit,
        state === BookingDialogState.Booked ? buildPhone() : undefined
      );
    // the header's sign-in is in the drawer on a phone: the width is set after a customer is signed in
    if (target.width) await setViewport(this.page, target.width);
    await this.open(target.room.hotel.id, target.stay, target.guests);
    await this.openRoom(target.room.room.name);
    if (state === BookingDialogState.Room) return;
    await this.bookInDialog.click();
    const witness = {
      [BookingDialogState.SignIn]: this.signInLink,
      [BookingDialogState.Phone]: this.phone,
      [BookingDialogState.Booked]: this.booked,
    }[state];
    await expect(witness).toBeVisible();
  }

  /** Opens the hotel with the stay and the guests in the address (as the list's View brings them) and waits for the rooms. */
  async open(hotelId: string, stay: Stay, guests: number): Promise<void> {
    await this.page.goto(buildHotelPath(hotelId, stay, guests));
    await expect(this.found).toBeVisible();
  }

  /** The room's card on the page. */
  locateCard(roomName: string): Locator {
    return this.page.getByRole('article').filter({
      has: this.page.getByRole('heading', { level: 3, name: roomName }),
    });
  }

  /** The card's action: «Забронювати» for a guest, «Докладніше» for staff; it opens the room's dialog. */
  locateCardAction(roomName: string, word: string = BOOKING_TEXT.book): Locator {
    return this.locateCard(roomName).getByRole('button', { name: word });
  }

  /** Presses the room card's action and waits for the room's dialog. */
  async openRoom(roomName: string, word: string = BOOKING_TEXT.book): Promise<void> {
    await this.locateCardAction(roomName, word).click();
    await expect(this.dialog).toBeVisible();
    await expect(this.dialog.getByRole('heading', { level: 2, name: roomName })).toBeVisible();
  }

  /** The dialog's summary value (a definition) that holds `text`. */
  locateSummaryValue(text: string | RegExp): Locator {
    return this.dialog.getByRole('definition').filter({ hasText: text });
  }

  /** The summary's term (`Заїзд`, `Гості` …). */
  locateSummaryTerm(term: string): Locator {
    return this.dialog.getByText(term, { exact: true });
  }
}
