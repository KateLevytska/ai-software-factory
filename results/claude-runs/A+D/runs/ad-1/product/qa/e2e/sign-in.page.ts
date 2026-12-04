import type { Locator, Page } from '@playwright/test';

/** What the sign-in page says. */
export const SIGN_IN_TEXT = {
  heading: 'Вхід',
  signIn: 'Увійти',
  emailInvalid: 'E-mail у форматі name@domain.ua — перевірте адресу.',
} as const;

/** The one sign-in page of every role, `/login`. */
export class SignInPage {
  private readonly page: Page;
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;

  constructor(page: Page) {
    this.page = page;
    this.email = page.getByLabel('E-mail');
    this.password = page.getByLabel('Пароль', { exact: true });
    this.submit = page.getByRole('button', { name: SIGN_IN_TEXT.signIn });
  }

  async open(): Promise<void> {
    await this.page.goto('login');
  }

  /** Signs in as a person does and waits until the page has left the sign-in. */
  async signIn(credentials: { email: string; password: string }): Promise<void> {
    await this.email.fill(credentials.email);
    await this.password.fill(credentials.password);
    await this.submit.click();
    await this.page.waitForURL(url => !url.pathname.endsWith('/login'));
  }
}
