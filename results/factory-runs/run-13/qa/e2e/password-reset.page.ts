import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { generateStrongPassword } from '../support/accounts.ts';
import { readPasswordResetCode } from '../support/password-reset.ts';
import { RESET_TEXT } from '../support/password-reset-texts.ts';
import { REGISTER_TEXT } from '../support/register-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { SIGN_IN_TEXT } from '../support/sign-in-texts.ts';
import { CodeStepPage } from './code-step.page.ts';
import { SignInPage } from './sign-in.page.ts';

/** The three screens of the page, in the order a person meets them. */
export enum ResetStep {
  Email = 'e-mail',
  Code = 'code and new password',
  Done = 'done',
}

/**
 * The password reset page `/password-reset`: the e-mail step, the step with the code and the
 * new password (its cells are the registration's code step), and the done message.
 */
export class PasswordResetPage {
  readonly emailHeading: Locator;
  readonly codeHeading: Locator;
  readonly doneHeading: Locator;
  readonly email: Locator;
  readonly request: Locator;
  readonly newPassword: Locator;
  readonly confirmation: Locator;
  readonly save: Locator;
  readonly doneLink: Locator;
  readonly code: CodeStepPage;

  constructor(private readonly page: Page) {
    this.emailHeading = page.getByRole('heading', { level: 1, name: RESET_TEXT.emailHeading });
    this.codeHeading = page.getByRole('heading', { level: 1, name: RESET_TEXT.codeHeading });
    this.doneHeading = page.getByRole('heading', { level: 1, name: RESET_TEXT.doneHeading });
    this.email = page.getByRole('textbox', { name: SIGN_IN_TEXT.emailLabel });
    this.request = page.getByRole('button', { name: RESET_TEXT.requestLabel });
    this.newPassword = page.getByRole('textbox', { name: RESET_TEXT.newFieldLabel });
    this.confirmation = page.getByRole('textbox', { name: REGISTER_TEXT.confirmationLabel });
    this.save = page.getByRole('button', { name: RESET_TEXT.saveLabel });
    this.doneLink = page.getByRole('link', { name: RESET_TEXT.doneLink });
    this.code = new CodeStepPage(page);
  }

  /** Opens `/password-reset` and waits until the e-mail step is there. */
  async open(): Promise<void> {
    await this.page.goto(AppRoute.Reset);
    await expect(this.emailHeading).toBeVisible();
  }

  /** Opens the sign-in page and follows its link «Забули пароль?» as a person does. */
  async openFromSignIn(): Promise<void> {
    await new SignInPage(this.page).open();
    await this.page.getByRole('link', { name: RESET_TEXT.forgotLink }).click();
    await expect(this.page).toHaveURL(AppRoute.Reset);
    await expect(this.emailHeading).toBeVisible();
  }

  /** Types the e-mail, presses the action and waits until the step with the code has replaced the e-mail step. */
  async enterEmailForCode(email: string): Promise<void> {
    await this.email.fill(email);
    await expect(this.request).toBeEnabled();
    await this.request.click();
    await expect(this.codeHeading).toBeVisible();
  }

  /** Types the new password and its confirmation (the password itself unless said). */
  async enterNewPassword(password: string, confirmation?: string): Promise<void> {
    await this.newPassword.fill(password);
    await this.confirmation.fill(confirmation ?? password);
  }

  /** Types the code and the new password, presses the action and waits for the done message. */
  async finishReset(code: string, password: string): Promise<void> {
    await this.code.typeCode(code);
    await this.enterNewPassword(password);
    await expect(this.save).toBeEnabled();
    await this.save.click();
    await expect(this.doneHeading).toBeVisible();
  }

  /** Goes through the page up to a step with a new e-mail; returns the new password when the step is the last one. */
  async openStep(step: ResetStep, api: APIRequestContext, email: string): Promise<string> {
    const password = generateStrongPassword();
    await this.open();
    if (step === ResetStep.Email) return password;
    await this.enterEmailForCode(email);
    if (step === ResetStep.Code) return password;
    await this.finishReset(await readPasswordResetCode(api, email), password);
    return password;
  }
}
