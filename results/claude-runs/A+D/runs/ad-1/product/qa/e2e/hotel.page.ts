import type { Locator, Page } from '@playwright/test';
import type { Stay } from '../support/dates.ts';

/** What a hotel's page says. */
export const HOTEL_TEXT = {
  details: 'Деталі',
  book: 'Забронювати',
  phone: 'Телефон для зв’язку',
  booked: 'Бронювання створено. Воно чекає на підтвердження готелю.',
  signInTitle: 'Потрібен вхід',
  signIn: 'Увійти',
} as const;

/** A hotel's page with the search of its free rooms in the URL. */
export class HotelPage {
  private readonly page: Page;
  readonly signInDialog: Locator;

  constructor(page: Page) {
    this.page = page;
    this.signInDialog = page.getByRole('dialog', { name: HOTEL_TEXT.signInTitle });
  }

  async open(hotelId: string, stay: Stay): Promise<void> {
    await this.page.goto(
      `hotels/${hotelId}?checkIn=${stay.checkIn}&checkOut=${stay.checkOut}&guests=1`
    );
  }

  /** Opens the details of a room by its name. */
  async openRoom(roomName: string): Promise<void> {
    const card = this.page.getByRole('article').filter({ hasText: roomName });
    await card.getByRole('button', { name: HOTEL_TEXT.details }).click();
  }

  /** The Book button of the open room. */
  findBookButton(): Locator {
    return this.page.getByRole('dialog').getByRole('button', { name: HOTEL_TEXT.book });
  }

  findPhoneField(): Locator {
    return this.page.getByRole('dialog').getByLabel(HOTEL_TEXT.phone);
  }

  findBookedMessage(): Locator {
    return this.page.getByRole('status').filter({ hasText: HOTEL_TEXT.booked });
  }
}
