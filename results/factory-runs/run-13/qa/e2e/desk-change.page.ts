import { expect, type Locator, type Page } from '@playwright/test';
import { BookingChangePage } from './booking-change.page.ts';
import { locateCardAction } from './reception.page.ts';
import { readDayOfDate, readMonthName } from '../support/dates.ts';
import { DESK_CHANGE_TEXT } from '../support/desk-change-texts.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RECEPTION_TEXT } from '../support/reception-texts.ts';
import { AppRoute } from '../support/routes.ts';

const WINDOW_PAGES_LIMIT = 15;

/** The change page of the front desk `/reception/bookings/:id/change`: the customer's form with the hotel fixed — the steps guests and dates and room, the new price and the question before saving. */
export class DeskChangePage {
  readonly heading: Locator;
  readonly save: Locator;
  readonly question: Locator;
  readonly back: Locator;
  readonly pinnedHotel: Locator;
  readonly changeHotelButton: Locator;
  readonly changeRoomButton: Locator;
  readonly closed: Locator;
  readonly roomCards: Locator;
  private readonly form: BookingChangePage;

  constructor(private readonly page: Page) {
    this.form = new BookingChangePage(page);
    this.heading = this.form.heading;
    this.save = this.form.save;
    this.question = this.form.question;
    this.back = page.getByRole('complementary').getByRole('link', { name: DESK_CHANGE_TEXT.back });
    this.pinnedHotel = page.getByText(DESK_CHANGE_TEXT.pinned, { exact: true });
    this.changeHotelButton = page.getByRole('button', { name: JOURNEY_TEXT.changeHotelButton });
    this.changeRoomButton = page.getByRole('button', { name: DESK_CHANGE_TEXT.changeRoom });
    this.closed = page.getByRole('alert').filter({ hasText: DESK_CHANGE_TEXT.closedTitle });
    this.roomCards = page.getByRole('article');
  }

  /** Opens the change page of a booking by its address and waits for its heading. */
  async open(bookingId: string): Promise<void> {
    await this.page.goto(`${AppRoute.Reception}/bookings/${bookingId}/change`);
    await this.form.waitToOpen();
  }

  /** The step's heading `level 3` by its words. */
  locateStep(name: string): Locator {
    return this.page.getByRole('heading', { level: 3, name, exact: true });
  }

  /** A line of the form by its words. */
  locateText(text: string): Locator {
    return this.page.getByText(text, { exact: true });
  }

  /** The button that chooses a room, by the room's name. */
  locateRoomChoice(roomName: string): Locator {
    return this.page.getByRole('button', { name: `${JOURNEY_TEXT.chooseRoom} ${roomName}` });
  }

  /** The button that opens the guests and dates step. */
  changeDatesButton(): Locator {
    return this.page.getByRole('button', { name: DESK_CHANGE_TEXT.changeDates });
  }

  /** Opens the room step so its rooms are offered. */
  async openRooms(): Promise<void> {
    await this.changeRoomButton.click();
  }

  /** Chooses a room of the offered ones by its name. */
  async chooseRoom(roomName: string): Promise<void> {
    await this.form.chooseRoom(roomName);
  }

  /** Presses the form's action and confirms the question that follows. */
  async saveAndConfirm(): Promise<void> {
    await this.form.saveAndConfirm();
  }

  /** Presses «Змінити» on a card of the front desk and waits for the change page's heading. */
  async openFromCard(card: Locator): Promise<void> {
    await locateCardAction(card, JOURNEY_TEXT.change).click();
    await expect(this.heading).toBeVisible();
  }

  /** Opens the dates step and chooses the stay in its calendar: its first day, then its last, then «Застосувати». */
  async chooseStay(checkIn: string, checkOut: string): Promise<void> {
    const panel = await this.openCalendar();
    await (await this.locateDay(panel, checkIn)).click();
    await (await this.locateDay(panel, checkOut)).click();
    await panel.getByRole('button', { name: RECEPTION_TEXT.apply }).click();
    await expect(panel).toBeHidden();
  }

  /** Adds one guest in the guests step (open since the dates step). */
  async addGuest(): Promise<void> {
    await this.page
      .getByRole('group', { name: DESK_CHANGE_TEXT.guestsGroup })
      .getByRole('button', { name: DESK_CHANGE_TEXT.moreGuests })
      .click();
  }

  /** Opens the dates step and its calendar. */
  async openCalendar(): Promise<Locator> {
    await this.changeDatesButton().click();
    await this.page.getByRole('textbox', { name: DESK_CHANGE_TEXT.datesField }).click();
    const panel = this.page.getByRole('dialog');
    await expect(panel.getByRole('grid')).toBeVisible();
    return panel;
  }

  /** The day's cell of an open calendar, paging forward until the calendar draws it (the booking window is a year long). */
  async locateDay(panel: Locator, date: string): Promise<Locator> {
    const { day, year } = readDayOfDate(date);
    const month = readMonthName(date, PRODUCT_CONFIG.identity.locale);
    const cell = panel.getByRole('gridcell', {
      name: new RegExp(`, ${month} ${day}, ${year}$`, 'i'),
    });
    for (let step = 0; step < WINDOW_PAGES_LIMIT && (await cell.count()) === 0; step += 1)
      await panel.getByRole('button', { name: RECEPTION_TEXT.nextMonth }).click();
    return cell;
  }
}
