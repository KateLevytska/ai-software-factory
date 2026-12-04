import { expect, type Locator, type Page } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import {
  buildNewRoomRoute,
  buildRoomFormRoute,
  CATEGORY_WORDS,
  readFeatureWord,
  ROOM_FORM_TEXT,
} from '../support/admin-rooms-texts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { OUTSIDE_CLICK_PX, type BrowserVisit, type RoomFields } from '../support/admin-rooms.ts';
import type { RoomCategory } from '../support/hotels.ts';
import type { ChosenFile } from '../support/profile-photo.ts';

/** What an admin types in a room's form when the journey adds a room (its category is the first of the list). */
export interface RoomFormValues {
  name: string;
  roomsCount: number;
  capacity: number;
  area: number;
  price: number;
  description: string;
}

/** The room's form `/admin/hotels/:id/rooms/new` and `/admin/rooms/:id`: its fields, the photos' queue, the one save and the question before leaving. */
export class AdminRoomFormPage {
  readonly heading: Locator;
  readonly name: Locator;
  readonly category: Locator;
  readonly rooms: Locator;
  readonly guests: Locator;
  readonly area: Locator;
  readonly price: Locator;
  readonly description: Locator;
  readonly counter: Locator;
  readonly queueRows: Locator;
  readonly save: Locator;
  readonly back: Locator;
  readonly alerts: Locator;
  readonly savedToast: Locator;
  readonly leaveDialog: Locator;
  readonly stay: Locator;
  readonly leave: Locator;
  readonly main: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main');
    this.heading = this.main.getByRole('heading', { level: 1, name: ROOM_FORM_TEXT.newHeading });
    this.name = this.main.getByRole('textbox', { name: ROOM_FORM_TEXT.name });
    this.category = this.main.getByRole('combobox', { name: ROOM_FORM_TEXT.category });
    this.rooms = this.main.getByRole('spinbutton', { name: ROOM_FORM_TEXT.rooms });
    this.guests = this.main.getByRole('spinbutton', { name: ROOM_FORM_TEXT.guests });
    this.area = this.main.getByRole('spinbutton', { name: ROOM_FORM_TEXT.area });
    this.price = this.main.getByRole('spinbutton', { name: ROOM_FORM_TEXT.price });
    this.description = this.main.getByRole('textbox', { name: ROOM_FORM_TEXT.description });
    this.counter = this.main.getByText(/^\d+ \/ \d+$/);
    this.queueRows = this.main.getByRole('listitem');
    this.save = this.main.getByRole('button', { name: ROOM_FORM_TEXT.save, exact: true });
    this.back = this.main.getByRole('link', { name: ROOM_FORM_TEXT.back, exact: true });
    this.alerts = this.main.getByRole('alert');
    this.savedToast = page.getByRole('status').filter({ hasText: ROOM_FORM_TEXT.savedTitle });
    this.leaveDialog = page.getByRole('dialog', { name: ROOM_FORM_TEXT.leaveTitle });
    this.stay = this.leaveDialog.getByRole('button', { name: ROOM_FORM_TEXT.stay, exact: true });
    this.leave = this.leaveDialog.getByRole('button', { name: ROOM_FORM_TEXT.leave, exact: true });
  }

  /** Puts a new admin into the browser and opens the form of a new room of the hotel. */
  async openNewAsAdmin(visit: BrowserVisit, hotelId: string): Promise<void> {
    await createBrowserUserSession({ page: this.page, ...visit }, AccountRole.Admin);
    await this.page.goto(buildNewRoomRoute(hotelId));
    await expect(this.name).toBeVisible();
  }

  /** Puts a new admin into the browser and opens the form of the room, filled with its values. */
  async openRoomAsAdmin(visit: BrowserVisit, roomId: string): Promise<void> {
    await createBrowserUserSession({ page: this.page, ...visit }, AccountRole.Admin);
    await this.page.goto(buildRoomFormRoute(roomId));
    await expect(this.name).toBeVisible();
  }

  /** Waits until the empty form of a new room is there. */
  async waitToOpen(): Promise<void> {
    await expect(this.heading).toBeVisible();
  }

  /** The button of a closed list: the field's own words, for the multiselect has no control a click reaches. */
  private locateFeaturesTrigger(): Locator {
    return this.main.getByText(ROOM_FORM_TEXT.features, { exact: true }).first();
  }

  /** Types a number into a field and leaves it, the way a person does. */
  private async typeNumber(field: Locator, value: number): Promise<void> {
    await field.fill(String(value));
    await field.blur();
  }

  /** Types a text into a field and leaves it. */
  private async typeText(field: Locator, text: string): Promise<void> {
    await field.fill(text);
    await field.blur();
  }

  /** Chooses the category from its list. */
  async chooseCategory(category: RoomCategory): Promise<void> {
    await this.category.click();
    await this.page.getByRole('option', { name: CATEGORY_WORDS[category] }).click();
  }

  /** Chooses the features, by their keys, from the multiselect, and closes its panel. */
  async chooseFeatures(keys: string[]): Promise<void> {
    await this.locateFeaturesTrigger().click();
    for (const key of keys)
      await this.page.getByRole('option', { name: readFeatureWord(key), exact: true }).click();
    await this.page.mouse.click(OUTSIDE_CLICK_PX, OUTSIDE_CLICK_PX);
    await expect(this.page.getByRole('listbox')).toHaveCount(0);
  }

  /** Types the facts that are given, each followed by leaving its field. */
  async enterFields(fields: RoomFields): Promise<void> {
    if (fields.name !== undefined) await this.typeText(this.name, fields.name);
    if (fields.category !== undefined) await this.chooseCategory(fields.category);
    if (fields.roomsCount !== undefined) await this.typeNumber(this.rooms, fields.roomsCount);
    if (fields.capacity !== undefined) await this.typeNumber(this.guests, fields.capacity);
    if (fields.area !== undefined) await this.typeNumber(this.area, fields.area);
    if (fields.pricePerNight !== undefined) await this.typeNumber(this.price, fields.pricePerNight);
    if (fields.description !== undefined) await this.typeText(this.description, fields.description);
    if (fields.features !== undefined) await this.chooseFeatures(fields.features);
  }

  /** Fills every fact (the first category of the list) and saves once the form allows it. */
  async createRoom(values: RoomFormValues): Promise<void> {
    await this.enterFields({
      name: values.name,
      roomsCount: values.roomsCount,
      capacity: values.capacity,
      area: values.area,
      pricePerNight: values.price,
      description: values.description,
    });
    await this.category.click();
    await this.page.getByRole('option').first().click();
    await expect(this.save).toBeEnabled();
    await this.submit();
  }

  /** The row of the photo in the queue by its file name. */
  locateQueueRow(fileName: string): Locator {
    return this.queueRows.filter({ hasText: fileName });
  }

  /** Chooses the files at once in the file dialog the way a person does. */
  async choosePhotos(files: ChosenFile[]): Promise<void> {
    const chooser = this.page.waitForEvent('filechooser');
    await this.main.getByText(ROOM_FORM_TEXT.addPhotos, { exact: true }).click();
    await (
      await chooser
    ).setFiles(
      files.map(file => ({ name: file.fileName, mimeType: file.mimeType, buffer: file.buffer }))
    );
  }

  /** Presses «Зберегти». */
  async submit(): Promise<void> {
    await this.save.click();
  }

  /** Presses «Назад» and waits for the question before leaving. */
  async askToLeave(): Promise<void> {
    await this.back.click();
    await expect(this.leaveDialog).toBeVisible();
  }
}
