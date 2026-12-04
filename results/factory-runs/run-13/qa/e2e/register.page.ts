import { expect, type Locator, type Page } from '@playwright/test';
import { buildRegistration, type RegistrationBody } from '../support/registration.ts';
import { CodeStepPage } from './code-step.page.ts';
import { REGISTER_TEXT } from '../support/register-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { REQUIREMENTS_LABEL } from '../support/other-fields-texts.ts';
import { expectRequirementsUnmet } from '../support/password-requirements.ts';

/** The registration page `/register`: its five fields, its action, and the way a visitor fills them. */
export class RegisterPage {
  readonly heading: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly confirmation: Locator;
  readonly submit: Locator;
  readonly requirements: Locator;
  readonly fields: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: REGISTER_TEXT.heading });
    this.firstName = page.getByRole('textbox', { name: REGISTER_TEXT.firstNameLabel });
    this.lastName = page.getByRole('textbox', { name: REGISTER_TEXT.lastNameLabel });
    this.email = page.getByRole('textbox', { name: REGISTER_TEXT.emailLabel });
    this.password = page.getByRole('textbox', { name: REGISTER_TEXT.maskedLabel, exact: true });
    this.confirmation = page.getByRole('textbox', { name: REGISTER_TEXT.confirmationLabel });
    this.submit = page.getByRole('button', { name: REGISTER_TEXT.submitLabel });
    this.requirements = page.getByRole('list', { name: REQUIREMENTS_LABEL });
    this.fields = page.getByRole('textbox');
  }

  /** Opens `/register` (or another address of it, with a return path) and waits until its form is there. */
  async open(address: string = AppRoute.Register): Promise<void> {
    await this.page.goto(address);
    await expect(this.heading).toBeVisible();
  }

  /** The alerts of the page that carry a text: the reason under a field. */
  locateAlert(text: string): Locator {
    return this.page.getByRole('alert').filter({ hasText: text });
  }

  /** Types the five fields as a visitor does; the confirmation is the password unless said. */
  async enterFields(registration: RegistrationBody, confirmation?: string): Promise<void> {
    await this.firstName.fill(registration.firstName);
    await this.lastName.fill(registration.lastName);
    await this.email.fill(registration.email);
    await this.password.fill(registration.password);
    await this.confirmation.fill(confirmation ?? registration.password);
  }

  /** Fills the form and presses the action. */
  async register(registration: RegistrationBody): Promise<void> {
    await this.enterFields(registration);
    await expect(this.submit).toBeEnabled();
    await this.submit.click();
  }

  /** Opens the page (at `address`), registers a fresh visitor, waits for the code step and returns what was entered. */
  async registerUntilCode(address: string = AppRoute.Register): Promise<RegistrationBody> {
    const registration = buildRegistration();
    await this.open(address);
    await this.register(registration);
    await new CodeStepPage(this.page).waitToOpen();
    return registration;
  }

  /** Touches every field and leaves it empty, so each one shows its reason. */
  async openAndLeaveEveryField(): Promise<void> {
    for (const field of [this.firstName, this.lastName, this.email, this.password]) {
      await field.focus();
    }
    await this.confirmation.focus();
    await this.confirmation.blur();
  }

  /** Asserts the list names every requirement and marks as met all of them except those at the given positions. */
  async expectRequirementsUnmet(unmet: number[]): Promise<void> {
    await expectRequirementsUnmet(this.requirements, unmet);
  }

  /** The strength word the meter names for the password (a word the design writes, e.g. «Слабкий»). */
  locateStrengthWord(word: string): Locator {
    return this.page.getByText(word, { exact: true });
  }
}
