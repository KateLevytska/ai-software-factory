import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { AccountRole, type Made } from '../support/accounts.ts';
import {
  HOTEL_FORM_TEXT,
  HOTEL_SAVE_PATH,
  PHOTO_UPLOAD_PATH,
  RENDITION_SIZES,
  SAMPLE_COUNTRY,
  SAMPLE_TIME_ZONE,
  SAMPLE_TIME_ZONE_SEARCH,
} from '../support/admin-hotel-form-texts.ts';
import { buildHotelFormRoute, ADMIN_HOTELS_NEW_ROUTE } from '../support/admin-hotels-texts.ts';
import { buildStarsCount } from '../support/admin-hotels-texts.ts';
import { ADMIN_FORM_TEXT } from '../support/admin-journey-texts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { AMENITY_WORDS } from '../support/hotels-list-texts.ts';
import { isApiUrl, type ApiRequest } from '../support/network.ts';
import type { ChosenFile } from '../support/profile-photo.ts';
import {
  QUEUE_ADD_NAME,
  buildMoveDownName,
  buildMoveUpName,
  buildRemoveName,
} from '../support/photos-texts.ts';
import { HttpStatus } from '../support/http.ts';

/** How long one attempt to close the open list panels waits before the next one starts. */
const PANEL_CLOSE_ATTEMPT_MS = 1_000;

/** What a test needs to put an admin into the browser. */
interface FormVisit {
  page?: Page;
  api: APIRequestContext;
  made: Made;
}

/** What a form fills for a new hotel: the name, and the map link when the test is about it. */
interface HotelFill {
  name: string;
  stars: number;
  mapLink: string;
}

/** What an admin types and chooses in a hotel's form when the journey adds a hotel. */
export interface HotelFormValues {
  name: string;
  city: string;
  country: string;
  stars: string;
  description: string;
  timeZone: string;
  timeZoneFilter: string;
  mapLink: string;
  amenity: string;
}

/** Whether a request is the form's save of a hotel (POST or PUT of `/admin/hotels[/id]`), not a read. */
function isSaveRequest(url: URL): boolean {
  return isApiUrl(url) && HOTEL_SAVE_PATH.test(url.pathname);
}

/**
 * The hotel's form `/admin/hotels/new` and `/admin/hotels/:id`: its fields found by their labels
 * (hidden labels are still the accessible names), the lists, the photos' queue, the one save, the
 * toast and the question before leaving.
 */
export class AdminHotelFormPage {
  readonly main: Locator;
  readonly newHeading: Locator;
  readonly changeHeading: Locator;
  readonly name: Locator;
  readonly city: Locator;
  readonly country: Locator;
  readonly stars: Locator;
  readonly description: Locator;
  readonly timeZone: Locator;
  readonly checkInTime: Locator;
  readonly mapLink: Locator;
  readonly receptionists: Locator;
  readonly save: Locator;
  readonly back: Locator;
  readonly savedToast: Locator;
  readonly leaveDialog: Locator;
  readonly leave: Locator;
  readonly stay: Locator;
  readonly notFound: Locator;
  readonly toList: Locator;
  readonly photoRows: Locator;
  readonly photoInput: Locator;
  readonly photoAlerts: Locator;
  readonly photoFailures: Locator;
  readonly listboxes: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main');
    this.newHeading = this.main.getByRole('heading', {
      level: 1,
      name: HOTEL_FORM_TEXT.newHeading,
    });
    this.changeHeading = this.main.getByRole('heading', {
      level: 1,
      name: HOTEL_FORM_TEXT.changeHeading,
    });
    this.name = this.main.getByRole('textbox', { name: HOTEL_FORM_TEXT.name });
    this.city = this.main.getByRole('textbox', { name: HOTEL_FORM_TEXT.city });
    this.country = this.main.getByRole('combobox', { name: HOTEL_FORM_TEXT.country });
    this.stars = this.main.getByRole('combobox', { name: HOTEL_FORM_TEXT.stars });
    this.description = this.main.getByRole('textbox', { name: HOTEL_FORM_TEXT.description });
    this.timeZone = this.main.getByRole('combobox', { name: HOTEL_FORM_TEXT.timeZone });
    this.checkInTime = this.main.getByRole('textbox', { name: HOTEL_FORM_TEXT.checkInTime });
    this.mapLink = this.main.getByRole('textbox', { name: HOTEL_FORM_TEXT.mapLink });
    this.receptionists = this.main.getByRole('combobox', { name: HOTEL_FORM_TEXT.receptionists });
    this.save = this.main.getByRole('button', { name: HOTEL_FORM_TEXT.save, exact: true });
    this.back = this.main.getByRole('link', { name: HOTEL_FORM_TEXT.back, exact: true });
    this.savedToast = page.getByRole('status').filter({ hasText: HOTEL_FORM_TEXT.saved });
    this.leaveDialog = page.getByRole('dialog', { name: HOTEL_FORM_TEXT.leaveTitle });
    this.leave = this.leaveDialog.getByRole('button', { name: HOTEL_FORM_TEXT.leave, exact: true });
    this.stay = this.leaveDialog.getByRole('button', { name: HOTEL_FORM_TEXT.stay, exact: true });
    this.notFound = this.main.getByRole('heading', { name: HOTEL_FORM_TEXT.notFound });
    this.toList = this.main.getByRole('link', { name: HOTEL_FORM_TEXT.toList });
    this.photoRows = this.main.getByRole('listitem');
    this.photoInput = this.main.getByLabel(QUEUE_ADD_NAME).first();
    this.photoAlerts = this.photoRows.getByRole('alert');
    this.photoFailures = page.getByText(ADMIN_FORM_TEXT.photoFailed);
    this.listboxes = page.getByRole('listbox');
  }

  /** Puts a new admin into the browser and opens the form of a new hotel. */
  async openNew(visit: FormVisit): Promise<void> {
    await createBrowserUserSession({ page: this.page, ...visit }, AccountRole.Admin);
    await this.page.goto(ADMIN_HOTELS_NEW_ROUTE);
    await expect(this.newHeading).toBeVisible();
  }

  /** Puts a new admin into the browser and opens the form of the hotel; waits until it shows its values. */
  async openHotel(visit: FormVisit, hotelId: string): Promise<void> {
    await createBrowserUserSession({ page: this.page, ...visit }, AccountRole.Admin);
    await this.page.goto(buildHotelFormRoute(hotelId));
    await expect(this.changeHeading).toBeVisible();
    await expect(this.name).not.toHaveValue('');
  }

  /** Opens the empty form (the browser already holds a session). */
  async open(): Promise<void> {
    await this.page.goto(ADMIN_HOTELS_NEW_ROUTE);
    await expect(this.newHeading).toBeVisible();
  }

  /** Opens the form of a hotel (the browser already holds a session) and waits until it holds the hotel's name. */
  async openFilled(hotelId: string, name: string): Promise<void> {
    await this.page.goto(buildHotelFormRoute(hotelId));
    await expect(this.name).toHaveValue(name);
  }

  /** A text field of the form by its label. */
  locateTextbox(label: string): Locator {
    return this.page.getByRole('textbox', { name: label });
  }

  /** A list field of the form by its label. */
  locateCombobox(label: string): Locator {
    return this.page.getByRole('combobox', { name: label });
  }

  /** The multiselect of the label: its hidden control is no target, the label's words are. */
  private locateMultiselectFace(label: string): Locator {
    return this.main.getByText(label, { exact: true });
  }

  /** Chooses the option of a select (the list closes and the field shows it). */
  async chooseFromSelect(field: Locator, option: string): Promise<void> {
    await field.click();
    await this.page.getByRole('option', { name: option, exact: true }).click();
    await expect(field).toHaveText(option);
    await expect(this.listboxes).toHaveCount(0);
  }

  /** Searches the time zones for the text and chooses the zone. */
  async chooseTimeZone(zone = SAMPLE_TIME_ZONE, search = SAMPLE_TIME_ZONE_SEARCH): Promise<void> {
    await this.timeZone.click();
    await this.page.getByRole('searchbox', { name: HOTEL_FORM_TEXT.timeZoneSearch }).fill(search);
    await this.page.getByRole('option', { name: zone, exact: true }).click();
    await expect(this.timeZone).toHaveText(zone);
    await expect(this.listboxes).toHaveCount(0);
  }

  /**
   * Closes the open list panel of a multiselect, which stays open after an option is chosen: Escape, and
   * a click on the page's heading when the focus was no longer in the panel; retried until no list is
   * open, so a panel that was still opening when the first attempt came is closed by the next one.
   */
  private async closeListPanels(): Promise<void> {
    await expect(async () => {
      await this.page.keyboard.press('Escape');
      await this.main.getByRole('heading', { level: 1 }).click();
      await expect(this.listboxes).toHaveCount(0, { timeout: PANEL_CLOSE_ATTEMPT_MS });
    }).toPass();
  }

  /** Opens the amenities and chooses the one with the word. */
  async chooseAmenity(word: string = AMENITY_WORDS.wifi): Promise<void> {
    await this.locateMultiselectFace(HOTEL_FORM_TEXT.amenities).click();
    await this.page.getByRole('option', { name: word, exact: true }).click();
    await this.closeListPanels();
  }

  /** Opens the receptionists and searches them by the text; the options stay open. */
  async searchReceptionists(search: string): Promise<void> {
    await this.locateMultiselectFace(HOTEL_FORM_TEXT.receptionists).click();
    await this.page
      .getByRole('searchbox', { name: HOTEL_FORM_TEXT.receptionistsSearch })
      .fill(search);
  }

  /** Opens the receptionists, searches them by the text and chooses the option that shows `shown`. */
  async chooseReceptionist(search: string, shown: string): Promise<void> {
    await this.searchReceptionists(search);
    await this.page.getByRole('option').filter({ hasText: shown }).first().click();
    await this.closeListPanels();
  }

  /** Fills every field the form requires for a hotel that can be saved. */
  async chooseRequiredValues(fill: HotelFill): Promise<void> {
    await this.name.fill(fill.name);
    await this.city.fill(fill.name);
    await this.chooseFromSelect(this.country, SAMPLE_COUNTRY);
    await this.chooseFromSelect(this.stars, buildStarsCount(fill.stars));
    await this.chooseTimeZone();
    await this.mapLink.fill(fill.mapLink);
  }

  /** Fills every field of the form the way a person does: typed text, options chosen from lists. */
  async enterFields(values: HotelFormValues): Promise<void> {
    await this.name.fill(values.name);
    await this.city.fill(values.city);
    await this.chooseFromSelect(this.country, values.country);
    await this.chooseFromSelect(this.stars, values.stars);
    await this.description.fill(values.description);
    await this.chooseTimeZone(values.timeZone, values.timeZoneFilter);
    await this.mapLink.fill(values.mapLink);
    await this.chooseAmenity(values.amenity);
    await this.newHeading.click();
  }

  /** Presses «Зберегти» once the form allows it and waits for the toast that says the hotel was saved. */
  async saveAndWaitForToast(): Promise<void> {
    await expect(this.save).toBeEnabled();
    await this.save.click();
    await expect(this.savedToast).toBeVisible();
  }

  /** Fills every field, saves the hotel and waits for the toast. */
  async createHotel(values: HotelFormValues): Promise<void> {
    await this.enterFields(values);
    await this.saveAndWaitForToast();
  }

  /** Chooses the files in the photos' queue at once, as one choice in the file dialog. */
  async choosePhotos(files: ChosenFile[]): Promise<void> {
    await this.photoInput.setInputFiles(
      files.map(file => ({ name: file.fileName, mimeType: file.mimeType, buffer: file.buffer }))
    );
  }

  /**
   * Waits until every photo of `names` has been sent: the API got its POST and the PUT of each rendition
   * (so many of each as photos), then its row shows no progress and its thumbnail. A rejected photo sends
   * nothing and is not named here. Only after this does a count of errors or requests prove anything.
   */
  async waitForUploads(requests: ApiRequest[], names: string[]): Promise<void> {
    await expect
      .poll(
        () =>
          requests.filter(
            request => request.method === 'POST' && request.path === PHOTO_UPLOAD_PATH
          ).length
      )
      .toBe(names.length);
    for (const size of RENDITION_SIZES)
      await expect
        .poll(
          () =>
            requests.filter(
              request => request.method === 'PUT' && request.path.endsWith(`/renditions/${size}`)
            ).length
        )
        .toBe(names.length);
    for (const name of names) {
      const row = this.locatePhotoRow(name);
      await expect(row.getByRole('progressbar')).toHaveCount(0);
      await expect(row.getByRole('presentation')).toBeVisible();
    }
  }

  /** The row of a photo in the queue, by its name. */
  locatePhotoRow(name: string): Locator {
    return this.photoRows.filter({ hasText: name });
  }

  locateMoveDown(name: string): Locator {
    return this.main.getByRole('button', { name: buildMoveDownName(name) });
  }

  locateMoveUp(name: string): Locator {
    return this.main.getByRole('button', { name: buildMoveUpName(name) });
  }

  locateRemove(name: string): Locator {
    return this.main.getByRole('button', { name: buildRemoveName(name) });
  }

  /** Answers every save of the form with a refusal of the fields; the reads are the API's. */
  async failSaves(fields: { field: string; message: string }[]): Promise<void> {
    await this.page.route(isSaveRequest, route => {
      if (route.request().method() === 'GET') return route.fallback();
      return route.fulfill({
        status: HttpStatus.Unprocessable,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          title: 'Unprocessable',
          status: HttpStatus.Unprocessable,
          errors: fields,
        }),
      });
    });
  }

  /** Holds the next save until the returned function is called. */
  async holdNextSave(): Promise<() => void> {
    let release: () => void = () => undefined;
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });
    await this.page.route(isSaveRequest, async route => {
      if (route.request().method() !== 'GET') await gate;
      await route.fallback();
    });
    return release;
  }
}
