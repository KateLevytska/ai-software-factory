import { expect, type Locator, type Page } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import { formatStayRange } from '../support/booking-change-ui.ts';
import { buildCalendarDayName, type Stay } from '../support/dates.ts';
import { buildHotelAddress } from '../support/hotel-page.ts';
import { HOTEL_PAGE_TEXT } from '../support/hotel-page-texts.ts';
import type { SearchQuery } from '../support/free-rooms.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  DATES_PLACEHOLDER,
  ERROR_RETRY,
  SEARCH_ACTION,
  STEPPER_LESS,
  STEPPER_MORE,
} from '../support/search-states-texts.ts';
import { CRUMB_HOTELS } from '../support/frame-texts.ts';
import { DATE_APPLY, DATE_NEXT_MONTH, DATE_PANEL_NAME } from '../support/choice-texts.ts';
import { VIEWER_NAME } from '../support/photo-texts.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { JOURNEY_GUESTS } from '../support/customer-journey.ts';
import { ListParam } from '../support/hotels-list-texts.ts';

const ROOMS_ROUTE = '**/hotels/*/rooms*';
const PHOTO_BUTTON = /^Відкрити фото \d+$/;
const ALL_PHOTOS = /^Усі фото · \d+$/;
const WHEEL_POINT_PX = 10;
const WHEEL_STEP_PX = 100;
const WHEEL_CHECK_MS = 200;
const WHEEL_TIMEOUT_MS = 20_000;
const CENTRE = 0.5;
const WHOLE = 1;

/** The direction a stepper's button moves its value. */
export enum StepperStep {
  More = 'more',
  Less = 'less',
}

/** A stepper of the search: its two buttons and the words of its value. */
export enum Stepper {
  Guests = 'Гості',
  Rooms = 'Номери',
}

/** The hotel's page `/hotels/:id`: the details, the search of free rooms, the cards of its result and the dialog of a room's booking. */
export class HotelPage {
  readonly dates: Locator;
  readonly rooms: Locator;
  readonly noRooms: Locator;
  readonly dialog: Locator;
  readonly bookInDialog: Locator;
  private readonly cards: CardsPage;

  constructor(private readonly page: Page) {
    this.cards = new CardsPage(page);
    this.dates = page.getByRole('textbox', { name: DATES_PLACEHOLDER });
    this.rooms = page.getByRole('article');
    this.noRooms = page.getByRole('status').filter({ hasText: JOURNEY_TEXT.noRooms });
    this.dialog = page.getByRole('dialog');
    this.bookInDialog = this.dialog.getByRole('button', { name: JOURNEY_TEXT.book, exact: true });
  }

  /**
   * Opens the hotel with the search in the address, as the list's View does. With `guests` given
   * (a journey that searched a stay) it also waits until the page shows the hotel's name.
   */
  async open(
    hotelId: string,
    search: Partial<SearchQuery> | Stay = {},
    guests?: number
  ): Promise<void> {
    const query = guests === undefined ? search : { ...search, guests };
    await this.page.goto(buildHotelAddress(hotelId, query));
    if (guests !== undefined) {
      await expect(this.locateName()).toBeVisible();
    }
  }

  /** An amount as the product writes a price. */
  readPrice(amount: number): Promise<string> {
    return this.cards.readPrice(amount);
  }

  /** The stay as the dates' field of this page writes it. */
  buildRangeText(stay: { checkIn: string; checkOut: string }): string {
    return formatStayRange(stay);
  }

  locateName(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  locateText(text: string | RegExp): Locator {
    return this.page.getByText(text, { exact: typeof text === 'string' });
  }

  locateHeading(name: string): Locator {
    return this.page.getByRole('heading', { name, exact: true });
  }

  /** The link of the not-found state (the header's menu has a «Готелі» of its own). */
  locateNotFoundLink(): Locator {
    return this.page.getByRole('status').getByRole('link', { name: CRUMB_HOTELS, exact: true });
  }

  locateMapFrame(): Locator {
    return this.page.getByTitle(HOTEL_PAGE_TEXT.mapFrame);
  }

  locateMapLink(): Locator {
    return this.page.getByRole('link', { name: HOTEL_PAGE_TEXT.mapLink });
  }

  locatePhotoPlaces(): Locator {
    return this.page.getByRole('button', { name: PHOTO_BUTTON });
  }

  /** Every picture place of the page (a figure); read it on a page that searched no rooms, whose cards have figures too. */
  locateGalleryPlaces(): Locator {
    return this.page.getByRole('figure');
  }

  locatePhoto(position: number): Locator {
    return this.page.getByRole('button', { name: `Відкрити фото ${position}`, exact: true });
  }

  locateAllPhotosChip(): Locator {
    return this.page.getByRole('button', { name: ALL_PHOTOS });
  }

  locateViewer(): Locator {
    return this.page.getByRole('dialog', { name: VIEWER_NAME, exact: true });
  }

  locateSearch(): Locator {
    return this.page.getByRole('search');
  }

  /**
   * Opens the dates' calendar and chooses a stay in it as a person does: the days of the month it
   * shows, moving to the next month while a day is not on the page, then «Застосувати».
   */
  async chooseStay(stay: { checkIn: string; checkOut: string }): Promise<void> {
    const panel = await this.openDatesPanel();
    for (const day of [stay.checkIn, stay.checkOut]) {
      const cell = this.locateDay(panel, day);
      while ((await cell.count()) === 0) {
        await panel.getByRole('button', { name: DATE_NEXT_MONTH }).click();
      }
      await cell.click();
    }
    await panel.getByRole('button', { name: DATE_APPLY }).click();
    await expect(panel).toBeHidden();
  }

  /** A day of the month a calendar shows, by its whole date: the month, the day and the year of its name (the days of the other months have no number). */
  private locateDay(panel: Locator, day: string): Locator {
    const name = buildCalendarDayName(day, PRODUCT_CONFIG.identity.locale);
    return panel
      .getByRole('gridcell', { name: new RegExp(`${name}$`, 'i') })
      .filter({ hasText: /\d/ });
  }

  locateDatesReason(): Locator {
    return this.locateSearch().getByRole('alert');
  }

  locateStepperValue(stepper: Stepper): Locator {
    return this.page.getByRole('group', { name: stepper, exact: true }).getByRole('status');
  }

  /** The error the search shows for a number of guests outside the limits (it lies under the stepper, beside its group). */
  locateGuestsReason(): Locator {
    return this.locateSearch().getByRole('alert');
  }

  async chooseStepperStep(stepper: Stepper, step: StepperStep): Promise<void> {
    const name = step === StepperStep.More ? STEPPER_MORE : STEPPER_LESS;
    await this.page
      .getByRole('group', { name: stepper, exact: true })
      .getByRole('button', { name })
      .click();
  }

  locateCategory(): Locator {
    return this.page.getByRole('combobox', { name: HOTEL_PAGE_TEXT.categoryField });
  }

  async chooseCategory(words: string): Promise<void> {
    await this.locateCategory().click();
    await this.page.getByRole('option', { name: words, exact: true }).click();
  }

  /** Opens the category's list and returns its options. */
  async openCategoryList(): Promise<Locator> {
    await this.locateCategory().click();
    return this.page.getByRole('option');
  }

  /** Aborts every request for rooms, then opens the page; waits until it shows its error. */
  async openWithRoomsFailing(hotelId: string, search: Partial<SearchQuery>): Promise<void> {
    await this.page.route(ROOMS_ROUTE, route => route.abort());
    await this.open(hotelId, search);
    await expect(this.locateRetry()).toBeVisible();
  }

  /** Lets the requests for rooms through again. */
  async restoreRooms(): Promise<void> {
    await this.page.unroute(ROOMS_ROUTE);
  }

  async search(): Promise<void> {
    await this.locateSearch().getByRole('button', { name: SEARCH_ACTION, exact: true }).click();
  }

  locateCardNames(): Locator {
    return this.rooms.getByRole('heading', { level: 3 });
  }

  /** Waits until the page shows the result of a search: its count says how many rooms it found. */
  async waitForFound(words: string): Promise<void> {
    await expect(this.locateText(words)).toBeVisible();
  }

  /** The picture of a room's card (its figure holds one image, which has no alternative text of its own). */
  locateCardPicture(name: string): Locator {
    return this.locateRoom(name).getByRole('figure').getByRole('presentation');
  }

  /** What the page's address holds for a key of the search (null when it holds none). */
  readSearchParam(key: string): string | null {
    return new URL(this.page.url()).searchParams.get(key);
  }

  locateRetry(): Locator {
    return this.page.getByRole('button', { name: ERROR_RETRY, exact: true });
  }

  /** Opens the hotel and asserts that no room is offered for the stay: the page says so and shows no card of the room. */
  async expectNothingOffered(hotelId: string, stay: Stay, roomName: string): Promise<void> {
    await this.open(hotelId, stay, JOURNEY_GUESTS);
    await expect(this.noRooms).toBeVisible();
    await expect(this.locateRoom(roomName)).toHaveCount(0);
  }

  /** Opens the hotel and asserts that the room is offered for the stay, and the page does not say there is none. */
  async expectOffered(hotelId: string, stay: Stay, roomName: string): Promise<void> {
    await this.open(hotelId, stay, JOURNEY_GUESTS);
    await expect(this.locateRoom(roomName)).toBeVisible();
    await expect(this.noRooms).toHaveCount(0);
  }

  /** Waits until the address is this hotel's page with the stay and the guests in its query. */
  async expectOpen(hotelId: string, stay: Stay, guests: number): Promise<void> {
    await expect(this.page).toHaveURL(url => {
      const query = url.searchParams;
      return (
        url.pathname === `/hotels/${hotelId}` &&
        query.get(ListParam.CheckIn) === stay.checkIn &&
        query.get(ListParam.CheckOut) === stay.checkOut &&
        query.get(ListParam.Guests) === String(guests)
      );
    });
  }

  /** The card of a room by its name. */
  locateRoom(roomName: string): Locator {
    return this.rooms.filter({
      has: this.page.getByRole('heading', { level: 3, name: roomName, exact: true }),
    });
  }

  /** Presses «Забронювати» on the room's card: its dialog opens. */
  async openRoom(roomName: string): Promise<void> {
    await this.page.getByRole('button', { name: `${JOURNEY_TEXT.book} ${roomName}` }).click();
    await expect(this.bookInDialog).toBeVisible();
  }

  /** Presses «Забронювати» on the room's card and then in its dialog. */
  async openAndBook(roomName: string): Promise<void> {
    await this.openRoom(roomName);
    await this.bookInDialog.click();
  }

  /** The dialog the booking answered with, by its title. */
  locateAnswer(title: string): Locator {
    return this.page.getByRole('dialog', { name: title });
  }

  /** Opens the dates' calendar with a press on its field and returns its panel once its days show. */
  async openDatesPanel(): Promise<Locator> {
    await this.dates.click();
    const panel = this.page.getByRole('dialog', { name: DATE_PANEL_NAME });
    await expect(panel.getByRole('grid')).toBeVisible();
    return panel;
  }

  /** The days of the open calendar that carry a number (the cells that fill a week's row do not), in the order of the month. */
  locateNumberedDays(panel: Locator): Locator {
    return panel.getByRole('gridcell').filter({ hasText: /\d/ });
  }

  /** Shows the next month of the open calendar, whose last days are then always ahead and inside the booking window. */
  async showNextMonth(panel: Locator): Promise<void> {
    await panel.getByRole('button', { name: DATE_NEXT_MONTH }).click();
  }

  /**
   * Scrolls the page with the mouse wheel, a step at a time as a person does, until the control is
   * inside the viewport. A box that clips its content with `overflow: hidden` does not scroll this
   * way, so a control it clips never comes into view and this fails.
   */
  private async scrollWithWheelTo(control: Locator): Promise<void> {
    await this.page.mouse.move(WHEEL_POINT_PX, WHEEL_POINT_PX);
    await expect(async () => {
      try {
        await expect(control).toBeInViewport({ ratio: WHOLE, timeout: WHEEL_CHECK_MS });
      } catch (error) {
        await this.page.mouse.wheel(0, WHEEL_STEP_PX);
        throw error;
      }
    }).toPass({ timeout: WHEEL_TIMEOUT_MS });
  }

  /**
   * Scrolls the page with the wheel until the control is inside the viewport (an ancestor's clip
   * counts), then presses it with the mouse where it lies: the press reaches whatever covers that
   * point, and Playwright does not scroll the control into view for it.
   */
  async chooseByMouse(control: Locator): Promise<void> {
    await this.scrollWithWheelTo(control);
    await expect(control).toBeInViewport({ ratio: WHOLE });
    const box = await control.boundingBox();
    if (box === null) throw new Error('the control has no box on the page');
    await this.page.mouse.click(box.x + box.width * CENTRE, box.y + box.height * CENTRE);
  }
}
