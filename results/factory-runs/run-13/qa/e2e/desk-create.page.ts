import { expect, type Locator, type Page } from '@playwright/test';
import { DATE_PANEL_NAME } from '../support/choice-texts.ts';
import type { Visitor } from '../support/desk-create.ts';
import { DESK_JOURNEY_TEXT } from '../support/desk-journey-texts.ts';
import type { Stay } from '../support/dates.ts';
import { RECEPTION_TEXT } from '../support/reception-texts.ts';
import { ReceptionPage } from './reception.page.ts';

/** The dialog of a new booking of `/reception`: who it is for, the stay, the free room and the action. */
export class DeskCreatePage {
  readonly dialog: Locator;
  readonly create: Locator;
  private readonly roomField: Locator;

  constructor(private readonly page: Page) {
    this.dialog = page.getByRole('dialog', { name: DESK_JOURNEY_TEXT.newBookingTitle });
    this.create = this.dialog.getByRole('button', { name: RECEPTION_TEXT.create, exact: true });
    this.roomField = this.dialog.getByRole('combobox', { name: 'Вільний номер' });
  }

  /** Opens the dialog with the page's «Створити». */
  async open(): Promise<void> {
    await this.page.getByRole('button', { name: RECEPTION_TEXT.create, exact: true }).click();
    await expect(this.dialog).toBeVisible();
  }

  /** Chooses the stay in the dialog's calendar, then the room by its name from the list the API offered. */
  private async chooseStayAndRoom(stay: Stay, roomName: string): Promise<void> {
    await new ReceptionPage(this.page).choosePeriod(stay.checkIn, stay.checkOut, {
      field: this.dialog.getByRole('textbox', { name: RECEPTION_TEXT.periodLabel }),
      panel: this.page.getByRole('dialog', { name: DATE_PANEL_NAME }),
    });
    await this.roomField.click();
    await this.page.getByRole('option', { name: new RegExp(roomName) }).click();
  }

  /** Books for a visitor: the first name, last name and phone, the stay and the room, then «Створити». */
  async createForVisitor(
    visitor: Visitor,
    target: { stay: Stay; roomName: string }
  ): Promise<void> {
    await this.dialog.getByRole('textbox', { name: "Ім'я" }).fill(visitor.firstName);
    await this.dialog.getByRole('textbox', { name: 'Прізвище' }).fill(visitor.lastName);
    await this.dialog.getByRole('textbox', { name: 'Телефон' }).fill(visitor.phone);
    await this.chooseStayAndRoom(target.stay, target.roomName);
    await this.create.click();
    await expect(this.dialog).toBeHidden();
  }

  /** Books for a customer by e-mail: «Клієнт», the e-mail, the stay and the room, then «Створити». */
  async createForCustomer(email: string, target: { stay: Stay; roomName: string }): Promise<void> {
    await this.dialog.getByRole('button', { name: RECEPTION_TEXT.customer, exact: true }).click();
    await this.dialog.getByRole('textbox', { name: 'Електронна пошта клієнта' }).fill(email);
    await this.chooseStayAndRoom(target.stay, target.roomName);
    await this.create.click();
    await expect(this.dialog).toBeHidden();
  }
}
