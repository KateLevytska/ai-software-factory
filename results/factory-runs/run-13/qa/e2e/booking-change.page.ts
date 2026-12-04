import { expect, type Locator, type Page } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import { DATE_NEXT_MONTH, DATE_PREVIOUS_MONTH } from '../support/choice-texts.ts';
import { buildChangeRoute, CHANGE_TEXT } from '../support/booking-change-ui.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { buildStayFromNextMonth } from '../support/dates.ts';
import { HOTELS_TEXT } from '../support/hotels-list-texts.ts';

/** The change form of a booking `/profile/bookings/:id/change`: the steps city, guests and dates, hotel and room, and the new price. */
export class BookingChangePage {
  readonly heading: Locator;
  readonly save: Locator;
  readonly question: Locator;
  readonly dates: Locator;
  readonly guests: Locator;
  readonly moreGuests: Locator;
  readonly lessGuests: Locator;
  readonly options: Locator;
  readonly datePanel: Locator;
  readonly summary: Locator;
  readonly unavailable: Locator;
  private readonly choices: ChoicesPage;

  constructor(private readonly page: Page) {
    this.choices = new ChoicesPage(page);
    this.heading = page.getByRole('heading', { level: 1, name: JOURNEY_TEXT.changeHeading });
    this.save = page
      .getByRole('complementary')
      .getByRole('button', { name: JOURNEY_TEXT.change, exact: true });
    this.question = page.getByRole('dialog', { name: JOURNEY_TEXT.changeQuestion });
    this.dates = page.getByRole('textbox', { name: CHANGE_TEXT.datesField });
    this.guests = page.getByRole('group', { name: HOTELS_TEXT.guests });
    this.moreGuests = this.guests.getByRole('button', { name: HOTELS_TEXT.more });
    this.lessGuests = this.guests.getByRole('button', { name: HOTELS_TEXT.less });
    this.options = page.getByRole('option');
    this.datePanel = page.getByRole('dialog', { name: HOTELS_TEXT.datePanel });
    this.summary = page.getByRole('complementary');
    this.unavailable = page.getByRole('alert').getByRole('heading', {
      level: 2,
      name: CHANGE_TEXT.unavailable,
    });
  }

  /** Waits until the form is open. */
  async waitToOpen(): Promise<void> {
    await expect(this.heading).toBeVisible();
  }

  /** Opens the hotel step and chooses the hotel from the list the city offers. */
  async chooseHotel(hotelName: string): Promise<void> {
    await this.openStep(JOURNEY_TEXT.changeHotelButton);
    await this.pickHotel(hotelName);
  }

  /** Chooses the room of the room step by its name. */
  async chooseRoom(roomName: string): Promise<void> {
    await this.page
      .getByRole('button', { name: new RegExp(`${JOURNEY_TEXT.chooseRoom}.*${roomName}`) })
      .click();
  }

  /** Moves the booking to another hotel's room: the hotel step, the room step, the action and its question. */
  async moveToRoom(target: { hotelName: string; roomName: string }): Promise<void> {
    await this.waitToOpen();
    await this.chooseHotel(target.hotelName);
    await this.chooseRoom(target.roomName);
    await this.saveAndConfirm();
  }

  /** Presses the form's action and confirms the question that follows. */
  async saveAndConfirm(): Promise<void> {
    await this.save.click();
    await this.question.getByRole('button', { name: JOURNEY_TEXT.change, exact: true }).click();
  }

  /** Opens the change form of a booking by its address and waits until it is open. */
  async open(bookingId: string): Promise<void> {
    await this.page.goto(buildChangeRoute(bookingId));
    await this.waitToOpen();
  }

  /** Presses the «Змінити» of a filled step by the name the page gives it («Змінити місто», …). */
  async openStep(buttonName: string): Promise<void> {
    await this.page.getByRole('button', { name: buttonName }).click();
  }

  /** Opens the city step and returns the list of its options. */
  async openCities(): Promise<Locator> {
    await this.openStep(CHANGE_TEXT.changeCity);
    await this.page.getByRole('combobox', { name: CHANGE_TEXT.cityField }).click();
    return this.options;
  }

  /** Opens the city step and chooses the city. */
  async chooseCity(city: string): Promise<void> {
    await this.openCities();
    await this.page.getByRole('option', { name: city, exact: true }).click();
  }

  /** Opens the list of the hotel step (it is open already) and returns its options. */
  async openHotels(): Promise<Locator> {
    await this.page.getByRole('combobox', { name: JOURNEY_TEXT.hotelField }).click();
    return this.options;
  }

  /** Chooses a hotel from the hotel step that is open already (after a city or a dates change); `chooseHotel` opens it first. */
  async pickHotel(hotelName: string): Promise<void> {
    await this.openHotels();
    await this.page.getByRole('option', { name: hotelName, exact: true }).click();
  }

  /** In the open dates step of an empty field: the calendar opens on this month, so it presses the first day of next month and the day `nights` later, then Apply. */
  async pickStayNextMonth(nights: number): Promise<void> {
    await this.dates.click();
    await expect(this.datePanel).toBeVisible();
    await this.choices.showNextMonth(this.datePanel);
    await this.chooseStay(nights);
  }

  /** In the open dates step of a field that holds next month's stay: the calendar opens on that month, so it presses the first day and the day `nights` later, then Apply. */
  async pickStayInShownMonth(nights: number): Promise<void> {
    await this.dates.click();
    await expect(this.datePanel).toBeVisible();
    await this.chooseStay(nights);
  }

  /** Opens the calendar of the empty dates field (it shows this month) and pages it to the month `monthsAhead` from now, back when it is negative. */
  async openCalendarAt(monthsAhead: number): Promise<Locator> {
    await this.dates.click();
    await expect(this.datePanel).toBeVisible();
    const title = this.choices.locateMonthTitle(this.datePanel);
    const direction = monthsAhead < 0 ? DATE_PREVIOUS_MONTH : DATE_NEXT_MONTH;
    for (let month = 0; month < Math.abs(monthsAhead); month++) {
      const before = await title.textContent();
      await this.datePanel.getByRole('button', { name: direction }).click();
      await expect(title).not.toHaveText(before ?? '');
    }
    return this.datePanel;
  }

  /** Presses a day of the open calendar, even one that is struck through, as a person may try. */
  async chooseDay(day: number): Promise<void> {
    await this.choices.locateDay(this.datePanel, day).click({ force: true });
  }

  /** The days of the open calendar that are the chosen start or end. */
  locateChosenDays(): Locator {
    return this.choices.locateChosenDays(this.datePanel);
  }

  /** One day of the open calendar. */
  locateDay(day: number): Locator {
    return this.choices.locateDay(this.datePanel, day);
  }

  private async chooseStay(nights: number): Promise<void> {
    const days = buildStayFromNextMonth(nights);
    await this.choices.locateDay(this.datePanel, days.startDay).click();
    await this.choices.locateDay(this.datePanel, days.endDay).click();
    await this.datePanel.getByRole('button', { name: HOTELS_TEXT.apply }).click();
    await expect(this.datePanel).toBeHidden();
  }

  /** The card of a room in the room step, by the room's name. */
  locateRoom(roomName: string): Locator {
    return this.page.getByRole('article').filter({
      has: this.page.getByRole('heading', { level: 3, name: roomName }),
    });
  }

  /** The line a step shows (its value or what opens it), by its words. */
  locateLine(text: string | RegExp): Locator {
    return this.page.getByRole('main').getByText(text, { exact: typeof text === 'string' });
  }

  /** The alert of the room taken meanwhile and of a refusal. */
  locateAlert(): Locator {
    return this.page.getByRole('alert');
  }
}
