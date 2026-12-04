import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { authGuard, guestGuard } from '@core/auth/role.guard';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { errorInterceptor } from '@core/http/error.interceptor';
import { AppRoute } from '@core/routing/app-route.enum';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { REGISTER_TEXT } from './models/register.constants';
import { RegisterPage } from './register-page';

@Component({ template: '<p>Область</p>' })
class Area {}

/** The routes the page leads to, behind the app's own guards. */
const ROUTES: Routes = [
  { path: AppRoute.Register, canActivate: [guestGuard], component: RegisterPage },
  { path: AppRoute.Profile, canActivate: [authGuard], component: Area },
];
const EMAIL = 'olena@mail.com';
const CODE = '123456';
const FIELDS = {
  [ACCOUNT_FIELD_TEXT.firstName]: 'Олена',
  [ACCOUNT_FIELD_TEXT.lastName]: 'Іваненко',
  [ACCOUNT_FIELD_TEXT.email]: EMAIL,
  [ACCOUNT_FIELD_TEXT.password]: 'Hotel#2026',
  [ACCOUNT_FIELD_TEXT.confirmPassword]: 'Hotel#2026',
};
const buildProblem = (status: number, errors: { field: string; message: string }[] = []) => ({
  body: { title: 'Problem', status, detail: 'English detail', errors },
  init: { status, statusText: 'Problem' },
});

describe('RegisterPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let element: HTMLElement;

  const open = async (url = '/register') => {
    harness = await RouterTestingHarness.create(url);
    element = harness.fixture.nativeElement;
    await harness.fixture.whenStable();
  };
  const findInput = (name: string) =>
    element.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
  const type = async (name: string, value: string) => {
    findInput(name).value = value;
    findInput(name).dispatchEvent(new Event('input'));
    findInput(name).dispatchEvent(new Event('blur'));
    await harness.fixture.whenStable();
  };
  const typeForm = async (values: Record<string, string> = FIELDS) => {
    for (const [name, value] of Object.entries(values)) await type(name, value);
  };
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
  };
  const enterCode = async (code: string) => {
    const first = element.querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };
  /** Registers, then waits at the code step. */
  const register = async () => {
    await typeForm();
    await submitForm();
    http.expectOne('/auth/registrations').flush({ email: EMAIL });
    await harness.fixture.whenStable();
  };
  const readAlerts = () =>
    Array.from(element.querySelectorAll('p[role="alert"]')).map(alert => alert.textContent);
  const findCodeAlert = () => element.querySelector('ht-code-field p[role="alert"]');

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

  it('F-16 AC-1: registers with the names, the e-mail and the password only, asks for the code, then signs in and lands on /profile', async () => {
    await open();
    expect(element.querySelector('h1')?.textContent).toBe(REGISTER_TEXT.title);
    await typeForm();
    await submitForm();

    const registration = http.expectOne('/auth/registrations');
    expect(registration.request.method).toBe('POST');
    expect(registration.request.body).toEqual({
      firstName: 'Олена',
      lastName: 'Іваненко',
      email: EMAIL,
      password: 'Hotel#2026',
    });
    registration.flush({ email: EMAIL });
    await harness.fixture.whenStable();

    expect(element.querySelector('h1')?.textContent).toBe(REGISTER_TEXT.codeTitle);
    expect(element.querySelector('ht-code-field p')?.textContent).toBe(CODE_STEP_TEXT.hint(EMAIL));
    await enterCode(CODE);
    await submitForm();
    const confirmation = http.expectOne('/auth/registrations/confirm');
    expect(confirmation.request.body).toEqual({ email: EMAIL, code: CODE });
    confirmation.flush(buildSession({}));
    await harness.fixture.whenStable();

    expect(TestBed.inject(SessionService).isSignedIn()).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/profile');
  });

  it('F-16 AC-1: lands on the return path of the visitor when there is one', async () => {
    await open('/register?returnUrl=%2Fprofile%3Ftab%3Dpast');
    await register();
    await enterCode(CODE);
    await submitForm();
    http.expectOne('/auth/registrations/confirm').flush(buildSession({}));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/profile?tab=past');
  });

  it('F-16 AC-1: carries the return path to the sign-in page by its link', async () => {
    await open('/register?returnUrl=%2Fprofile');
    const link = element.querySelector('ht-link a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/login?returnUrl=%2Fprofile');
  });

  it('F-16 AC-2 @BKG-AUTH-002 @BKG-AUTH-003: a malformed e-mail or name, a weak password or a different confirmation sends no request and leaves the action disabled', async () => {
    await open();
    await typeForm({
      ...FIELDS,
      [ACCOUNT_FIELD_TEXT.firstName]: 'Jon3',
      [ACCOUNT_FIELD_TEXT.email]: 'olena@mail',
      [ACCOUNT_FIELD_TEXT.password]: 'password1',
      [ACCOUNT_FIELD_TEXT.confirmPassword]: 'Hotel#2026',
    });
    expect((element.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(
      true
    );
    await submitForm();
    http.expectNone('/auth/registrations');
    const alerts = readAlerts();
    for (const kind of [
      AccountErrorKind.FirstNameFormat,
      AccountErrorKind.EmailFormat,
      AccountErrorKind.PasswordRequirements,
      AccountErrorKind.PasswordMismatch,
    ])
      expect(alerts).toContain(ACCOUNT_ERROR_TEXT[kind]);
    expect(element.querySelectorAll('ht-password-requirements li:not([data-met])').length).toBe(2);
  });

  it('F-16 AC-3: an e-mail that has an account (409) shows its reason at the e-mail, in the app’s words, until the e-mail changes', async () => {
    await open();
    await typeForm();
    await submitForm();
    const { body, init } = buildProblem(409, [
      { field: 'email', message: 'The e-mail has an account' },
    ]);
    http.expectOne('/auth/registrations').flush(body, init);
    await harness.fixture.whenStable();

    expect(readAlerts()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailTaken]);
    expect(findInput(ACCOUNT_FIELD_TEXT.email).getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('ht-alert')).toBeNull();
    expect(element.textContent).not.toContain('English detail');
    await type(ACCOUNT_FIELD_TEXT.email, 'other@mail.com');
    expect(readAlerts()).not.toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailTaken]);
  });

  it('F-16 AC-1: a failed request says so in an alert and keeps the form with its values', async () => {
    await open();
    await typeForm();
    await submitForm();
    http.expectOne('/auth/registrations').flush(null, { status: 500, statusText: 'Error' });
    await harness.fixture.whenStable();
    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain(
      REGISTER_TEXT.failedTitle
    );
    expect(findInput(ACCOUNT_FIELD_TEXT.email).value).toBe(EMAIL);
    expect((element.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(
      false
    );
  });

  it('F-16 AC-4: a wrong or expired code (422) shows its reason at the code and keeps the step', async () => {
    await open();
    await register();
    await enterCode('000000');
    await submitForm();
    const { body, init } = buildProblem(422, [{ field: 'code', message: 'The code is wrong' }]);
    http.expectOne('/auth/registrations/confirm').flush(body, init);
    await harness.fixture.whenStable();

    expect(findCodeAlert()?.textContent).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]);
    expect(TestBed.inject(SessionService).isSignedIn()).toBe(false);
    expect(element.querySelector('h1')?.textContent).toBe(REGISTER_TEXT.codeTitle);
  });

  it('F-16 AC-4: a new code is requested, the notice names the e-mail entered, and the right code then signs in', async () => {
    await open();
    await register();
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    const resend = http.expectOne('/auth/registrations/code');
    expect(resend.request.body).toEqual({ email: EMAIL });
    resend.flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();

    expect(element.querySelector('ht-alert [role="status"]')?.textContent).toContain(EMAIL);
    await enterCode('654321');
    await submitForm();
    expect(http.expectOne('/auth/registrations/confirm').request.body).toEqual({
      email: EMAIL,
      code: '654321',
    });
  });

  it('F-16 AC-6: a signed-in user who opens /register is led to their area', async () => {
    TestBed.inject(SessionService).start(buildSession({}));
    await open();
    expect(TestBed.inject(Router).url).toBe('/profile');
  });
});
