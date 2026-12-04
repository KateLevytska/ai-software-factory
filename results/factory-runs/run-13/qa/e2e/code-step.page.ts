import { expect, type Locator, type Page } from '@playwright/test';
import { CODE_STEP_TEXT, REGISTER_TEXT } from '../support/register-texts.ts';

/** The code step that registration and the sign-in of an unconfirmed e-mail share: the cells, the action, a new code. */
export class CodeStepPage {
  readonly heading: Locator;
  readonly cells: Locator;
  readonly submit: Locator;
  readonly resend: Locator;
  readonly error: Locator;
  readonly notice: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: REGISTER_TEXT.codeHeading });
    this.cells = page.getByRole('textbox', { name: CODE_STEP_TEXT.cellName });
    this.submit = page.getByRole('button', { name: CODE_STEP_TEXT.submitLabel });
    this.resend = page.getByRole('button', { name: CODE_STEP_TEXT.resendName });
    this.error = page.getByRole('alert');
    this.notice = page.getByRole('status');
  }

  /** Waits until the code step has replaced the form. */
  async waitToOpen(): Promise<void> {
    await expect(this.heading).toBeVisible();
    await expect(this.cells.first()).toBeVisible();
  }

  /** Types a code into the cells, one digit after another, as a person does. */
  async typeCode(code: string): Promise<void> {
    await this.cells.first().click();
    await this.cells.first().pressSequentially(code);
  }

  /** Types a code and presses the action. */
  async enterCode(code: string): Promise<void> {
    await this.typeCode(code);
    await expect(this.submit).toBeEnabled();
    await this.submit.click();
  }

  /** Pastes a code into the first cell (the context must have been given the clipboard permissions). */
  async enterPastedCode(text: string): Promise<void> {
    await this.page.evaluate(value => navigator.clipboard.writeText(value), text);
    await this.cells.first().focus();
    await this.page.keyboard.press('ControlOrMeta+V');
  }

  /** Asserts the cells hold the digits one each, in order. */
  async expectCells(digits: string[]): Promise<void> {
    await expect(this.cells).toHaveCount(digits.length);
    for (const [index, digit] of digits.entries()) {
      await expect(this.cells.nth(index)).toHaveValue(digit);
    }
  }
}
