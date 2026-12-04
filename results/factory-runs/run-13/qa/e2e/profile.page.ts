import { expect, type Locator, type Page } from '@playwright/test';
import { AccountRole, type TestUser, type TestUserOptions } from '../support/accounts.ts';
import { buildPhone } from '../support/free-rooms.ts';
import type { ChosenFile } from '../support/profile-photo.ts';
import { PROFILE_TEXT } from '../support/profile-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { setViewport } from '../support/viewports.ts';
import { HeaderPage, type HeaderVisit } from './header.page.ts';

const REQUIREMENTS_NAME = 'Вимоги до пароля';

/** The three fields of the personal data, as a person types them. */
export interface PersonalData {
  firstName?: string;
  lastName?: string;
  phone?: string;
}

/** The three fields of the password dialog, as a person types them. */
export interface PasswordEntry {
  current: string;
  next: string;
  confirmation?: string;
}

/** The profile page `/profile`: the card with the photo, the personal data, the password row and the dialog of the password. */
export class ProfilePage {
  readonly heading: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly phone: Locator;
  readonly save: Locator;
  readonly changePhoto: Locator;
  readonly changePassword: Locator;
  readonly bookingsHeading: Locator;
  readonly dialog: Locator;
  readonly currentPassword: Locator;
  readonly newPassword: Locator;
  readonly confirmation: Locator;
  readonly submitPassword: Locator;
  readonly cancelPassword: Locator;
  readonly requirements: Locator;
  private readonly main: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main');
    this.heading = page.getByRole('heading', { level: 1, name: PROFILE_TEXT.heading });
    this.firstName = this.main.getByRole('textbox', { name: PROFILE_TEXT.firstNameLabel });
    this.lastName = this.main.getByRole('textbox', { name: PROFILE_TEXT.lastNameLabel });
    this.phone = this.main.getByRole('textbox', { name: PROFILE_TEXT.phoneLabel });
    this.save = this.main.getByRole('button', { name: PROFILE_TEXT.saveName });
    this.changePhoto = this.main.getByRole('button', { name: PROFILE_TEXT.changePhotoName });
    this.changePassword = this.main.getByRole('button', { name: PROFILE_TEXT.openDialogName });
    this.bookingsHeading = this.main.getByRole('heading', { name: PROFILE_TEXT.bookingsHeading });
    this.dialog = page.getByRole('dialog', { name: PROFILE_TEXT.openDialogName });
    this.currentPassword = this.dialog.getByRole('textbox', {
      name: PROFILE_TEXT.currentLabel,
    });
    this.newPassword = this.dialog.getByRole('textbox', { name: PROFILE_TEXT.newLabel });
    this.confirmation = this.dialog.getByRole('textbox', { name: PROFILE_TEXT.confirmationLabel });
    this.submitPassword = this.dialog.getByRole('button', {
      name: PROFILE_TEXT.dialogSubmitName,
      exact: true,
    });
    this.cancelPassword = this.dialog.getByRole('button', { name: PROFILE_TEXT.cancelName });
    this.requirements = this.dialog.getByRole('list', { name: REQUIREMENTS_NAME });
  }

  /** Opens `/profile` and waits until the form holds the person's data. */
  async open(): Promise<void> {
    await this.page.goto(AppRoute.Profile);
    await expect(this.heading).toBeVisible();
    await expect(this.firstName).toBeVisible();
  }

  /** Creates a user (a customer with a phone unless `options` say otherwise), signs them in through `/login` and opens their profile. */
  async signInAndOpen(
    visit: HeaderVisit,
    options: TestUserOptions = { role: AccountRole.Customer, phone: buildPhone() }
  ): Promise<TestUser> {
    const user = await new HeaderPage(this.page).signInAs(visit, options);
    await this.open();
    return user;
  }

  /** Sets the window to `width` px (the header's user button hides below the menu's width, so sign in first) and opens the profile again. */
  async openAtWidth(width: number): Promise<void> {
    await setViewport(this.page, width);
    await this.open();
  }

  /** The card's heading: the name with the role in brackets. */
  locateNameWithRole(text: string): Locator {
    return this.main.getByRole('heading', { level: 2, name: text, exact: true });
  }

  /** A text of the card as written (the e-mail's state, the initials of the avatar). */
  locateText(text: string): Locator {
    return this.main.getByText(text, { exact: true });
  }

  /** The e-mail row: the address and whether it is confirmed. */
  locateEmailRow(email: string): Locator {
    return this.main.getByText(email);
  }

  /** The reason shown under a field or at the photo (an alert) with exactly this text. */
  locateAlert(text: string): Locator {
    return this.page.getByRole('alert').filter({ hasText: text });
  }

  /** The reason shown in the password dialog (an alert) with this text. */
  locateDialogAlert(text: string): Locator {
    return this.dialog.getByRole('alert').filter({ hasText: text });
  }

  /** A toast (a status) with this title. */
  locateToast(title: string): Locator {
    return this.page.getByRole('status').filter({ hasText: title });
  }

  /** Types the given fields as a person does, one after another. */
  async enterPersonalData(data: PersonalData): Promise<void> {
    if (data.firstName !== undefined) await this.firstName.fill(data.firstName);
    if (data.lastName !== undefined) await this.lastName.fill(data.lastName);
    if (data.phone !== undefined) await this.phone.fill(data.phone);
  }

  /** Types the three fields, presses «Зберегти» and waits for the toast that says the data was saved. */
  async saveData(data: Required<PersonalData>): Promise<void> {
    await this.enterPersonalData(data);
    await this.save.click();
    await expect(this.locateToast(PROFILE_TEXT.savedTitle)).toBeVisible();
  }

  /** Types the given fields and leaves each of them, so that the form shows what it holds against them. */
  async enterPersonalDataAndLeave(data: PersonalData): Promise<void> {
    await this.enterPersonalData(data);
    if (data.firstName !== undefined) await this.firstName.blur();
    if (data.lastName !== undefined) await this.lastName.blur();
    if (data.phone !== undefined) await this.phone.blur();
  }

  /** Presses «Змінити фото» and picks the file in the file dialog. */
  async choosePhoto(file: ChosenFile): Promise<void> {
    const chooser = this.page.waitForEvent('filechooser');
    await this.changePhoto.click();
    await (
      await chooser
    ).setFiles({ name: file.fileName, mimeType: file.mimeType, buffer: file.buffer });
  }

  /** The addresses of the pictures the page shows without a name (the avatar's photo and the backdrop). */
  async readShownPictureSources(): Promise<string[]> {
    return this.page
      .getByRole('presentation')
      .evaluateAll(pictures => pictures.map(picture => picture.getAttribute('src') ?? ''));
  }

  /** Waits until the page shows the stored photo with this id. */
  async expectShowsPhoto(photoId: string): Promise<void> {
    if (!photoId) throw new Error('expectShowsPhoto needs the id of a stored photo');
    await expect
      .poll(async () => (await this.readShownPictureSources()).some(src => src.includes(photoId)))
      .toBe(true);
  }

  /** Opens the dialog of the password and waits for it. */
  async openPasswordDialog(): Promise<void> {
    await this.changePassword.click();
    await expect(this.dialog).toBeVisible();
  }

  /** Types the three fields of the dialog; the confirmation repeats the new password unless it is given. */
  async enterPassword(entry: PasswordEntry): Promise<void> {
    await this.currentPassword.fill(entry.current);
    await this.newPassword.fill(entry.next);
    await this.confirmation.fill(entry.confirmation ?? entry.next);
  }
}
