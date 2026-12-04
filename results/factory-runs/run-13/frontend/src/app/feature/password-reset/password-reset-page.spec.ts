import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { guestGuard } from '@core/auth/role.guard';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { errorInterceptor } from '@core/http/error.interceptor';
import { AppRoute } from '@core/routing/app-route.enum';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { PASSWORD_RESET_TEXT } from './models/password-reset.constants';
import { PasswordResetPage } from './password-reset-page';

@Component({ template: '<p>Вхід</p>' })
class Area {}

/** The routes the page leads to, behind the app's own guards. */
const ROUTES: Routes = [
  { path: AppRoute.PasswordReset, canActivate: [guestGuard], component: PasswordResetPage },
  { path: AppRoute.Login, canActivate: [guestGuard], component: Area },
  { path: AppRoute.Profile, component: Area },
];
const EMAIL = 'olena@mail.com';
const CODE = '123456';
const PASSWORD = 'Hotel#2026';
const NO_CONTENT = { status: 204, statusText: 'No Content' };
const buildProblem = (status: number, errors: { field: string; message: string }[] = []) => ({
  body: { title: 'Problem', status, detail: 'English detail', errors },
  init: { status, statusText: 'Problem' },
});

describe('PasswordResetPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let element: HTMLElement;

  const open = async () => {
    harness = await RouterTestingHarness.create('/password-reset');
    element = harness.fixture.nativeElement;
    await harness.fixture.whenStable();
  };
  const waitUntilStable = () => harness.fixture.whenStable();
  const findInput = (name: string) =>
    element.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
  const type = async (name: string, value: string) => {
    findInput(name).value = value;
    findInput(name).dispatchEvent(new Event('input'));
    findInput(name).dispatchEvent(new Event('blur'));
    await waitUntilStable();
  };
  const enterCode = async (code: string) => {
    const first = element.querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await waitUntilStable();
  };
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await waitUntilStable();
  };
  const isSubmitDisabled = () =>
    (element.querySelector('button[type="submit"]') as HTMLButtonElement).disabled;
  const readAlerts = () =>
    Array.from(element.querySelectorAll('p[role="alert"]')).map(alert => alert.textContent);
  const findCodeAlert = () => element.querySelector('ht-code-field p[role="alert"]');
  /** Asks for the code, then waits at the second step. */
  const askForCode = async () => {
    await type(ACCOUNT_FIELD_TEXT.email, EMAIL);
    await submitForm();
    http.expectOne('/auth/password-resets').flush(null, NO_CONTENT);
    await waitUntilStable();
  };
  const typePasswords = async (password: string, confirmation: string) => {
    await type(ACCOUNT_FIELD_TEXT.newPassword, password);
    await type(ACCOUNT_FIELD_TEXT.confirmPassword, confirmation);
  };

  beforeEach(() => {
    clearStoredSession();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter(ROUTES, withComponentInputBinding()),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    clearStoredSession();
  });

  it('F-17 AC-1: asks for a code by e-mail, sets the new password with the code, and leads to sign-in', async () => {
    await open();
    expect(element.querySelector('h1')?.textContent).toBe(PASSWORD_RESET_TEXT.emailTitle);
    await askForCode();

    expect(element.querySelector('h1')?.textContent).toBe(PASSWORD_RESET_TEXT.codeTitle);
    expect(element.querySelector('ht-code-field p')?.textContent).toBe(
      PASSWORD_RESET_TEXT.codeHint(EMAIL)
    );
    await enterCode(CODE);
    await typePasswords(PASSWORD, PASSWORD);
    expect(isSubmitDisabled()).toBe(false);
    await submitForm();

    const reset = http.expectOne('/auth/password-resets/confirm');
    expect(reset.request.method).toBe('POST');
    expect(reset.request.body).toEqual({ email: EMAIL, code: CODE, password: PASSWORD });
    reset.flush(null, NO_CONTENT);
    await waitUntilStable();

    expect(element.querySelector('h1')?.textContent).toBe(PASSWORD_RESET_TEXT.doneTitle);
    expect(element.querySelector('ht-alert [role="status"]')?.textContent).toContain(
      PASSWORD_RESET_TEXT.doneAlert
    );
    (element.querySelector('ht-link-button a') as HTMLAnchorElement).click();
    await waitUntilStable();
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('F-17 AC-1: the first step has the way back to sign-in', async () => {
    await open();
    const link = element.querySelector('ht-link a') as HTMLAnchorElement;
    expect(link.textContent).toBe(PASSWORD_RESET_TEXT.backToSignIn);
    expect(link.getAttribute('href')).toBe('/login');
  });

  it('F-17 AC-2: goes on to the same step whether or not the e-mail has an account, and says only "if there is an account"', async () => {
    await open();
    await type(ACCOUNT_FIELD_TEXT.email, 'nobody@mail.com');
    await submitForm();
    http.expectOne('/auth/password-resets').flush(null, NO_CONTENT);
    await waitUntilStable();

    expect(element.querySelector('h1')?.textContent).toBe(PASSWORD_RESET_TEXT.codeTitle);
    expect(element.querySelector('ht-code-field p')?.textContent).toBe(
      PASSWORD_RESET_TEXT.codeHint('nobody@mail.com')
    );
  });

  it('F-17 AC-3 @BKG-AUTH-002: a malformed e-mail shows its error and sends no request', async () => {
    await open();
    await type(ACCOUNT_FIELD_TEXT.email, 'olena@mail');
    expect(isSubmitDisabled()).toBe(true);
    await submitForm();

    http.expectNone('/auth/password-resets');
    expect(readAlerts()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
    expect(element.querySelector('h1')?.textContent).toBe(PASSWORD_RESET_TEXT.emailTitle);
  });

  it('F-17 AC-3 @BKG-AUTH-003: a weak password or a different confirmation shows its error and sends no request', async () => {
    await open();
    await askForCode();
    await enterCode(CODE);
    await typePasswords('password1', 'Hotel#2026');
    expect(isSubmitDisabled()).toBe(true);
    await submitForm();

    http.expectNone('/auth/password-resets/confirm');
    expect(readAlerts()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements]);
    expect(readAlerts()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordMismatch]);
  });

  it('F-17 AC-3: a code without all its digits sends no request and says so at the code', async () => {
    await open();
    await askForCode();
    await enterCode('12');
    await typePasswords(PASSWORD, PASSWORD);
    await submitForm();

    http.expectNone('/auth/password-resets/confirm');
    expect(findCodeAlert()?.textContent).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeFormat]);
  });

  it('F-17 AC-3: a wrong or expired code (422) shows its reason at the code, keeps the step and clears once the code changes', async () => {
    await open();
    await askForCode();
    await enterCode('000000');
    await typePasswords(PASSWORD, PASSWORD);
    await submitForm();
    const { body, init } = buildProblem(422, [{ field: 'code', message: 'The code is wrong' }]);
    http.expectOne('/auth/password-resets/confirm').flush(body, init);
    await waitUntilStable();

    expect(findCodeAlert()?.textContent).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]);
    expect(element.querySelector('h1')?.textContent).toBe(PASSWORD_RESET_TEXT.codeTitle);
    expect(element.textContent).not.toContain('English detail');
    await enterCode('111111');
    expect(findCodeAlert()?.textContent).toBe('');
  });

  it('F-17 AC-3 @BKG-AUTH-003: a password the server refuses (422) shows its reason at the password', async () => {
    await open();
    await askForCode();
    await enterCode(CODE);
    await typePasswords(PASSWORD, PASSWORD);
    await submitForm();
    const { body, init } = buildProblem(422, [{ field: 'password', message: 'Too weak' }]);
    http.expectOne('/auth/password-resets/confirm').flush(body, init);
    await waitUntilStable();

    expect(readAlerts()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements]);
    expect(element.querySelector('ht-alert')).toBeNull();
  });

  it('F-17 AC-3: an e-mail the server refuses (422) shows its reason at the e-mail until it changes', async () => {
    await open();
    await type(ACCOUNT_FIELD_TEXT.email, EMAIL);
    await submitForm();
    const { body, init } = buildProblem(422, [{ field: 'email', message: 'Bad e-mail' }]);
    http.expectOne('/auth/password-resets').flush(body, init);
    await waitUntilStable();

    expect(readAlerts()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
    await type(ACCOUNT_FIELD_TEXT.email, 'other@mail.com');
    expect(readAlerts()).not.toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
  });

  it('F-17 AC-1: a failed request for the code says so in an alert and keeps the e-mail', async () => {
    await open();
    await type(ACCOUNT_FIELD_TEXT.email, EMAIL);
    await submitForm();
    http.expectOne('/auth/password-resets').flush(null, { status: 500, statusText: 'Error' });
    await waitUntilStable();

    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain(
      PASSWORD_RESET_TEXT.sendFailedTitle
    );
    expect(findInput(ACCOUNT_FIELD_TEXT.email).value).toBe(EMAIL);
    expect(isSubmitDisabled()).toBe(false);
  });

  it('F-17 AC-1: a failed save says so in an alert and keeps the code and the password', async () => {
    await open();
    await askForCode();
    await enterCode(CODE);
    await typePasswords(PASSWORD, PASSWORD);
    await submitForm();
    http
      .expectOne('/auth/password-resets/confirm')
      .flush(null, { status: 500, statusText: 'Error' });
    await waitUntilStable();

    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain(
      PASSWORD_RESET_TEXT.saveFailedTitle
    );
    expect(findInput(ACCOUNT_FIELD_TEXT.newPassword).value).toBe(PASSWORD);
    expect(isSubmitDisabled()).toBe(false);
  });

  it('F-17 AC-1: a new code is requested for the e-mail entered, and the notice names it', async () => {
    await open();
    await askForCode();
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    const resend = http.expectOne('/auth/password-resets');
    expect(resend.request.body).toEqual({ email: EMAIL });
    resend.flush(null, NO_CONTENT);
    await waitUntilStable();

    expect(element.querySelector('ht-alert [role="status"]')?.textContent).toContain(
      PASSWORD_RESET_TEXT.resent(EMAIL)
    );
  });

  it('F-17 AC-1: a failed request for a new code says so over the code', async () => {
    await open();
    await askForCode();
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    http.expectOne('/auth/password-resets').flush(null, { status: 500, statusText: 'Error' });
    await waitUntilStable();

    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain(
      CODE_STEP_TEXT.resendFailedTitle
    );
  });

  it('F-17 AC-3: a 422 at a field this step does not show (the e-mail on save) still says the save failed', async () => {
    await open();
    await askForCode();
    await enterCode(CODE);
    await typePasswords(PASSWORD, PASSWORD);
    await submitForm();
    const { body, init } = buildProblem(422, [{ field: 'email', message: 'Bad e-mail' }]);
    http.expectOne('/auth/password-resets/confirm').flush(body, init);
    await waitUntilStable();

    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain(
      PASSWORD_RESET_TEXT.saveFailedTitle
    );
    expect(isSubmitDisabled()).toBe(false);
  });

  it('F-17 AC-3: a 422 on asking for a new code says so over the code', async () => {
    await open();
    await askForCode();
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    const { body, init } = buildProblem(422, [{ field: 'email', message: 'Bad e-mail' }]);
    http.expectOne('/auth/password-resets').flush(body, init);
    await waitUntilStable();

    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain(
      PASSWORD_RESET_TEXT.resendFailedTitle
    );
  });

  it('F-17 AC-3: a 422 at a field the first step does not have still says the code was not sent', async () => {
    await open();
    await type(ACCOUNT_FIELD_TEXT.email, EMAIL);
    await submitForm();
    const { body, init } = buildProblem(422, [{ field: 'code', message: 'Odd' }]);
    http.expectOne('/auth/password-resets').flush(body, init);
    await waitUntilStable();

    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain(
      PASSWORD_RESET_TEXT.sendFailedTitle
    );
  });

  it('F-17 AC-1: a signed-in user who opens /password-reset is led to their area', async () => {
    TestBed.inject(SessionService).start(buildSession({}));
    await open();
    expect(TestBed.inject(Router).url).toBe('/profile');
  });
});
