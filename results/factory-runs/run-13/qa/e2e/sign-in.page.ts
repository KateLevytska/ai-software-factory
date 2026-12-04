import { expect, type Locator, type Page } from '@playwright/test';
import type { TestUser } from '../support/accounts.ts';
import { AppRoute } from '../support/routes.ts';
import { SIGN_IN_TEXT } from '../support/sign-in-texts.ts';
import { InvitationPage } from './invitation.page.ts';

/** The sign-in page `/login`: its two fields, its action, and the way a person signs in through them. */
export class SignInPage {
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly registerLink: Locator;
  readonly heading: Locator;

  constructor(private readonly page: Page) {
    this.registerLink = page.getByRole('link', { name: SIGN_IN_TEXT.registerLink });
    this.email = page.getByRole('textbox', { name: SIGN_IN_TEXT.emailLabel });
    this.password = page.getByRole('textbox', { name: SIGN_IN_TEXT.maskedLabel });
    this.submit = page.getByRole('button', { name: SIGN_IN_TEXT.submitLabel });
    this.heading = page.getByRole('heading', { level: 1, name: SIGN_IN_TEXT.heading });
  }

  /** Opens `/login` and waits until its form is there. */
  async open(): Promise<void> {
    await this.page.goto(AppRoute.Login);
    await expect(this.heading).toBeVisible();
  }

  /** Presses the link to the registration page and waits until the router has opened it and left the sign-in page. */
  async openRegistration(): Promise<void> {
    await this.registerLink.click();
    await expect(this.page).toHaveURL(AppRoute.Register);
    await expect(this.heading).toBeHidden();
  }

  /** Presses the link to the invitation page and waits until the router has opened it and left the sign-in page. */
  async openInvitation(): Promise<void> {
    await this.page.getByRole('link', { name: SIGN_IN_TEXT.invitationLink }).click();
    await expect(this.page).toHaveURL(AppRoute.Invitation);
    await expect(this.heading).toBeHidden();
    await expect(new InvitationPage(this.page).heading).toBeVisible();
  }

  /** Fills the e-mail and the password as a person types them and presses the action. */
  async signIn(user: Pick<TestUser, 'email' | 'password'>): Promise<void> {
    await this.email.fill(user.email);
    await this.password.fill(user.password);
    await expect(this.submit).toBeEnabled();
    await this.submit.click();
  }

  /** Types the e-mail and the password and leaves the password field, without pressing the action. */
  async enterFields(email: string, password: string): Promise<void> {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.password.blur();
  }

  /** The alert that shows `text`, over the form or under a field. */
  locateAlert(text: string): Locator {
    return this.page.getByRole('alert').filter({ hasText: text });
  }

  /** The two fields still hold what the person typed. */
  async expectValuesKept(entered: Pick<TestUser, 'email' | 'password'>): Promise<void> {
    await expect(this.email).toHaveValue(entered.email);
    await expect(this.password).toHaveValue(entered.password);
  }

  /** Waits until the app has led the person away from `/login`, to the area of their role. */
  async waitToLeave(): Promise<void> {
    await expect(this.heading).toBeHidden();
    await expect(this.page).not.toHaveURL(new RegExp(`${AppRoute.Login}(\\?|$)`));
  }
}
