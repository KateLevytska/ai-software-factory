import { expect, type Locator, type Page } from '@playwright/test';
import type { InvitationAcceptance } from '../support/staff.ts';
import { INVITATION_TEXT } from '../support/invitation.ts';
import { expectRequirementsUnmet } from '../support/password-requirements.ts';
import { REQUIREMENTS_LABEL } from '../support/other-fields-texts.ts';
import { REGISTER_TEXT } from '../support/register-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { CodeStepPage } from './code-step.page.ts';

/** The invitation page `/invitation`: the e-mail, the code step, the names, the password with its confirmation and the action. */
export class InvitationPage {
  readonly heading: Locator;
  readonly email: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly password: Locator;
  readonly confirmation: Locator;
  readonly submit: Locator;
  readonly requirements: Locator;
  readonly codeStep: CodeStepPage;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: INVITATION_TEXT.heading });
    this.email = page.getByRole('textbox', { name: REGISTER_TEXT.emailLabel });
    this.firstName = page.getByRole('textbox', { name: REGISTER_TEXT.firstNameLabel });
    this.lastName = page.getByRole('textbox', { name: REGISTER_TEXT.lastNameLabel });
    this.password = page.getByRole('textbox', { name: REGISTER_TEXT.maskedLabel, exact: true });
    this.confirmation = page.getByRole('textbox', { name: REGISTER_TEXT.confirmationLabel });
    this.submit = page.getByRole('button', { name: INVITATION_TEXT.submitLabel });
    this.requirements = page.getByRole('list', { name: REQUIREMENTS_LABEL });
    this.codeStep = new CodeStepPage(page);
  }

  /** Opens `/invitation` and waits until its form is there. */
  async open(): Promise<void> {
    await this.page.goto(AppRoute.Invitation);
    await expect(this.heading).toBeVisible();
  }

  /** The alerts of the page that carry a text: the reason under a field. */
  locateAlert(text: string): Locator {
    return this.page.getByRole('alert').filter({ hasText: text });
  }

  /** Types the e-mail, the code, the names and the password as a person does; the confirmation is the password unless said. */
  async enterFields(form: InvitationAcceptance, confirmation?: string): Promise<void> {
    await this.email.fill(form.email);
    await this.codeStep.typeCode(form.code);
    await this.firstName.fill(form.firstName);
    await this.lastName.fill(form.lastName);
    await this.password.fill(form.password);
    await this.confirmation.fill(confirmation ?? form.password);
  }

  /** Fills the form and presses the action. */
  async accept(form: InvitationAcceptance): Promise<void> {
    await this.enterFields(form);
    await expect(this.submit).toBeEnabled();
    await this.submit.click();
  }

  /** Asserts the list names every requirement and marks as met all of them except those at the given positions. */
  async expectRequirementsUnmet(unmet: number[]): Promise<void> {
    await expectRequirementsUnmet(this.requirements, unmet);
  }

  /** Touches every field and leaves it empty, so each one shows its reason. */
  async openAndLeaveEveryField(): Promise<void> {
    await this.email.focus();
    await this.codeStep.cells.first().focus();
    for (const field of [this.firstName, this.lastName, this.password]) {
      await field.focus();
    }
    await this.confirmation.focus();
    await this.confirmation.blur();
  }
}
