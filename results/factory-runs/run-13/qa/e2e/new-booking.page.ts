import { expect, type Locator, type Page } from '@playwright/test';
import type { Stay } from '../support/dates.ts';
import { buildVisitor, type Visitor } from '../support/desk-create.ts';
import { NEW_BOOKING_TEXT } from '../support/new-booking-texts.ts';
import { RECEPTION_TEXT } from '../support/reception-texts.ts';
import {
  pickCalendarDay,
  pickStayInCalendar,
  locateCalendarDay,
} from '../support/stay-calendar.ts';

/** The desk's dialog «Нове бронювання», opened from `/reception` with «Створити»: its two kinds of guest, the stay, the room and what the dialog says about them. */
export class NewBookingDialog {
  readonly dialog: Locator;
  readonly customerButton: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly phone: Locator;
  readonly email: Locator;
  readonly period: Locator;
  readonly room: Locator;
  readonly roomOptions: Locator;
  readonly hotel: Locator;
  readonly create: Locator;
  readonly cancel: Locator;
  private readonly calendar: Locator;
  private readonly moreGuests: Locator;
  private readonly openButton: Locator;

  constructor(private readonly page: Page) {
    this.dialog = page.getByRole('dialog', { name: NEW_BOOKING_TEXT.title });
    this.customerButton = this.dialog.getByRole('button', { name: NEW_BOOKING_TEXT.customer });
    this.firstName = this.dialog.getByRole('textbox', { name: NEW_BOOKING_TEXT.firstName });
    this.lastName = this.dialog.getByRole('textbox', { name: NEW_BOOKING_TEXT.lastName });
    this.phone = this.dialog.getByRole('textbox', { name: NEW_BOOKING_TEXT.phone });
    this.email = this.dialog.getByRole('textbox', { name: NEW_BOOKING_TEXT.email });
    this.period = this.dialog.getByRole('textbox', { name: NEW_BOOKING_TEXT.period });
    this.room = this.dialog.getByRole('combobox', { name: NEW_BOOKING_TEXT.room });
    this.roomOptions = page.getByRole('option');
    this.hotel = this.dialog.getByRole('combobox', { name: NEW_BOOKING_TEXT.hotel });
    this.create = this.dialog.getByRole('button', { name: NEW_BOOKING_TEXT.create });
    this.cancel = this.dialog.getByRole('button', { name: NEW_BOOKING_TEXT.cancel });
    this.calendar = this.dialog.getByRole('dialog', { name: NEW_BOOKING_TEXT.calendar });
    this.moreGuests = this.dialog.getByRole('button', { name: NEW_BOOKING_TEXT.moreGuests });
    this.openButton = page.getByRole('button', { name: RECEPTION_TEXT.create });
  }

  /** Presses «Створити» of the page's head and waits until the dialog is open. */
  async open(): Promise<void> {
    await this.openButton.click();
    await expect(this.dialog).toBeVisible();
  }

  /** The line of the dialog that holds `text` (a notice or an error). */
  locateText(text: string | RegExp): Locator {
    return this.dialog.getByText(text);
  }

  /** The number of guests, read as «2 гості». */
  locateGuests(text: string): Locator {
    return this.dialog.getByRole('status').filter({ hasText: text });
  }

  /** Types the visitor's first name, last name and phone. */
  async typeVisitor(visitor: Visitor): Promise<void> {
    await this.firstName.fill(visitor.firstName);
    await this.lastName.fill(visitor.lastName);
    await this.phone.fill(visitor.phone);
  }

  /** Switches to a customer and types the e-mail. */
  async typeCustomer(email: string): Promise<void> {
    await this.customerButton.click();
    await this.email.fill(email);
  }

  /** Opens the stay's calendar and chooses the check-in and check-out days. */
  async chooseStay(stay: Stay): Promise<void> {
    await this.period.click();
    await pickStayInCalendar(this.calendar, stay.checkIn, stay.checkOut);
  }

  /** Asserts that a day of the stay's calendar can (or cannot) be chosen; the calendar is opened when it is shut and paged to the day's month. */
  async expectDayChoosable(date: string, choosable: boolean): Promise<void> {
    if (!(await this.calendar.isVisible())) await this.period.click();
    await expect(this.calendar).toBeVisible();
    const day = await locateCalendarDay(this.calendar, date);
    if (choosable) await expect(day).toBeEnabled();
    else await expect(day).toBeDisabled();
  }

  /** Chooses the first day of a stay in the calendar (opened when it is shut), without a check-out. */
  async chooseCheckIn(date: string): Promise<void> {
    if (!(await this.calendar.isVisible())) await this.period.click();
    await pickCalendarDay(this.calendar, date);
  }

  /** Chooses a day of the open calendar after the check-in: its last day, without «Застосувати». */
  async chooseCheckOut(date: string): Promise<void> {
    await pickCalendarDay(this.calendar, date);
  }

  /** The «Застосувати» of the stay's calendar. */
  locateApply(): Locator {
    return this.calendar.getByRole('button', { name: RECEPTION_TEXT.apply });
  }

  /** Raises the number of guests to `guests`, one press at a time. */
  async chooseGuests(guests: number): Promise<void> {
    for (let count = 1; count < guests; count += 1) await this.moreGuests.click();
  }

  /** Opens the list of free rooms. */
  async openRooms(): Promise<void> {
    await expect(this.room).toBeEnabled();
    await this.room.click();
  }

  /** Chooses the free room whose option holds the name. */
  async chooseRoom(name: string): Promise<void> {
    await this.openRooms();
    await this.roomOptions.filter({ hasText: name }).click();
  }

  /** Types a new visitor, chooses the stay and opens the list of the rooms free for it. */
  async openRoomsFor(stay: Stay): Promise<void> {
    await this.typeVisitor(buildVisitor());
    await this.chooseStay(stay);
    await this.openRooms();
  }

  /** Types the visitor, chooses the stay and the room: a booking ready to be created. */
  async prepareVisitorBooking(visitor: Visitor, stay: Stay, roomName: string): Promise<void> {
    await this.typeVisitor(visitor);
    await this.chooseStay(stay);
    await this.chooseRoom(roomName);
  }

  /** Types the customer's e-mail, chooses the stay and the room and presses «Створити». */
  async createForCustomer(email: string, stay: Stay, roomName: string): Promise<void> {
    await this.typeCustomer(email);
    await this.chooseStay(stay);
    await this.chooseRoom(roomName);
    await this.create.click();
  }
}
