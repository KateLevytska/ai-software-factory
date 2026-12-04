import type { Locator, Page } from '@playwright/test';

/** What the admin's pages say. */
export const ADMIN_TEXT = {
  addHotel: 'Додати готель',
  name: 'Назва',
  city: 'Місто',
  country: 'Країна',
  save: 'Зберегти',
  created: 'Готель додано. Тепер додайте його номери.',
  add: 'Додати',
  email: 'E-mail',
  hotel: 'Готель',
  invite: 'Запросити',
  invited: 'Запрошення надіслано.',
  invitedState: 'Запрошено',
  build: 'Сформувати',
  noData: 'Немає даних для показу: за цей період не було ні бронювань, ні дій.',
  download: 'Завантажити CSV',
} as const;

/** The admin's hotels, staff and reports pages. */
export class AdminPages {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async openHotels(): Promise<void> {
    await this.page.goto('admin/hotels');
  }

  async openStaff(): Promise<void> {
    await this.page.goto('admin/staff');
  }

  async openReports(): Promise<void> {
    await this.page.goto('admin/reports');
  }

  /** Fills a new hotel's required fields and saves it. */
  async addHotel(hotel: { name: string; city: string }): Promise<void> {
    await this.page.getByRole('link', { name: ADMIN_TEXT.addHotel }).click();
    await this.page.getByLabel(ADMIN_TEXT.name).fill(hotel.name);
    await this.page.getByLabel(ADMIN_TEXT.city).fill(hotel.city);
    await this.page.getByLabel(ADMIN_TEXT.country).fill('Україна');
    await this.page.getByRole('button', { name: ADMIN_TEXT.save }).click();
  }

  /** Invites a receptionist of a hotel from the staff page. */
  async sendInvitation(email: string, hotelName: string): Promise<void> {
    await this.page.getByRole('button', { name: ADMIN_TEXT.add, exact: true }).click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel(ADMIN_TEXT.email).fill(email);
    await dialog.getByRole('combobox', { name: ADMIN_TEXT.hotel }).click();
    await this.page.getByRole('option', { name: new RegExp(hotelName) }).click();
    await dialog.getByRole('button', { name: ADMIN_TEXT.invite }).click();
  }

  /** The staff table's row of an e-mail. */
  findStaffRow(email: string): Locator {
    return this.page.getByRole('row').filter({ hasText: email });
  }

  /** Builds the report of one hotel for the default period. */
  async buildHotelReport(hotelName: string): Promise<void> {
    await this.page.getByRole('combobox', { name: ADMIN_TEXT.hotel }).click();
    await this.page.getByRole('option', { name: hotelName }).click();
    await this.page.getByRole('button', { name: ADMIN_TEXT.build }).click();
  }
}
