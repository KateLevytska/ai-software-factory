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
import { Role } from '@shared/api/generated/api-models';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { InvitationPage } from './invitation-page';
import { INVITATION_FORM_TEXT, INVITATION_TEXT } from './models/invitation.constants';

@Component({ template: '<p>Область</p>' })
class Area {}

/** The routes the page leads to, behind the app's own guards. */
const ROUTES: Routes = [
  { path: AppRoute.Invitation, canActivate: [guestGuard], component: InvitationPage },
  { path: AppRoute.Reception, canActivate: [authGuard], component: Area },
  { path: AppRoute.AdminHotels, canActivate: [authGuard], component: Area },
  { path: AppRoute.Profile, canActivate: [authGuard], component: Area },
];
const EMAIL = 'reception@mail.com';
const CODE = '123456';
const FIELDS = {
  [ACCOUNT_FIELD_TEXT.email]: EMAIL,
  [ACCOUNT_FIELD_TEXT.firstName]: 'Андрій',
  [ACCOUNT_FIELD_TEXT.lastName]: 'Мельник',
  [ACCOUNT_FIELD_TEXT.password]: 'Hotel#2026',
  [ACCOUNT_FIELD_TEXT.confirmPassword]: 'Hotel#2026',
};
const ACCEPT_URL = '/auth/invitations/accept';
const buildProblem = (status: number, errors: { field: string; message: string }[] = []) => ({
  body: { title: 'Problem', status, detail: 'English detail', errors },
  init: { status, statusText: 'Problem' },
});

describe('InvitationPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let element: HTMLElement;

  const open = async () => {
    harness = await RouterTestingHarness.create('/invitation');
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
  const enterCode = async (code: string) => {
    const first = element.querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };
  const typeForm = async (values: Record<string, string> = FIELDS, code = CODE) => {
    for (const [name, value] of Object.entries(values)) await type(name, value);
    await enterCode(code);
  };
  const findSubmit = () => element.querySelector('button[type="submit"]') as HTMLButtonElement;
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
  };
  const sendNewCode = async () => {
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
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

  it('F-18 AC-1 @BKG-STAFF-001: sends the e-mail, the code, the names and the password only, then signs the receptionist in and lands on /reception', async () => {
    await open();
    expect(element.querySelector('h1')?.textContent).toBe(INVITATION_TEXT.title);
    await typeForm();
    expect(findSubmit().disabled).toBe(false);
    await submitForm();

    const accepted = http.expectOne(ACCEPT_URL);
    expect(accepted.request.method).toBe('POST');
    expect(accepted.request.body).toEqual({
      email: EMAIL,
      code: CODE,
      firstName: 'Андрій',
      lastName: 'Мельник',
      password: 'Hotel#2026',
    });
    accepted.flush(buildSession({}, Role.Receptionist));
    await harness.fixture.whenStable();

    expect(TestBed.inject(SessionService).isSignedIn()).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/reception');
  });

  it('F-18 AC-1 @BKG-STAFF-001: an invited admin lands on /admin/hotels', async () => {
    await open();
    await typeForm();
    await submitForm();
    http.expectOne(ACCEPT_URL).flush(buildSession({}, Role.Admin));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/admin/hotels');
  });

  it('F-18 AC-1: has no header and no footer, one h1 and the link back to sign-in', async () => {
    await open();
    expect(element.querySelectorAll('h1')).toHaveLength(1);
    expect(element.querySelector('header ht-brand-logo, ht-header, ht-footer, footer')).toBeNull();
    const link = element.querySelector('ht-link a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/login');
    expect(link.textContent).toContain(INVITATION_TEXT.backToSignIn);
  });

  it('F-18 AC-2 @BKG-AUTH-002 @BKG-AUTH-003: a malformed e-mail or name, a weak password, a different confirmation or a short code sends no request and leaves the action disabled', async () => {
    await open();
    await typeForm(
      {
        ...FIELDS,
        [ACCOUNT_FIELD_TEXT.email]: 'reception@mail',
        [ACCOUNT_FIELD_TEXT.firstName]: 'Jon3',
        [ACCOUNT_FIELD_TEXT.password]: 'password1',
        [ACCOUNT_FIELD_TEXT.confirmPassword]: 'Hotel#2026',
      },
      '12'
    );
    expect(findSubmit().disabled).toBe(true);
    await submitForm();
    http.expectNone(ACCEPT_URL);
    const alerts = readAlerts();
    for (const kind of [
      AccountErrorKind.EmailFormat,
      AccountErrorKind.FirstNameFormat,
      AccountErrorKind.PasswordRequirements,
      AccountErrorKind.PasswordMismatch,
      AccountErrorKind.CodeFormat,
    ])
      expect(alerts).toContain(ACCOUNT_ERROR_TEXT[kind]);
  });

  it('F-18 AC-2: a wrong or expired code (422) shows its reason at the code, in the app’s words, until the code changes', async () => {
    await open();
    await typeForm(FIELDS, '000000');
    await submitForm();
    const { body, init } = buildProblem(422, [{ field: 'code', message: 'The code is wrong' }]);
    http.expectOne(ACCEPT_URL).flush(body, init);
    await harness.fixture.whenStable();

    expect(findCodeAlert()?.textContent).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]);
    expect(element.textContent).not.toContain('English detail');
    expect(element.querySelector('ht-alert')).toBeNull();
    expect(TestBed.inject(SessionService).isSignedIn()).toBe(false);
    await enterCode(CODE);
    expect(findCodeAlert()?.textContent).toBe('');
  });

  it('F-18 AC-2 @BKG-AUTH-003: a field the server refuses (422) shows its reason at that field until it changes', async () => {
    await open();
    await typeForm();
    await submitForm();
    const { body, init } = buildProblem(422, [{ field: 'password', message: 'Too weak' }]);
    http.expectOne(ACCEPT_URL).flush(body, init);
    await harness.fixture.whenStable();

    expect(readAlerts()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements]);
    await type(ACCOUNT_FIELD_TEXT.password, 'Hotel#2027');
    expect(readAlerts()).not.toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements]);
  });

  it('F-18 AC-2: a new code is requested for the e-mail entered, the notice names it, and the right code then signs in', async () => {
    await open();
    await typeForm(FIELDS, '');
    await sendNewCode();
    const resend = http.expectOne('/auth/invitations/code');
    expect(resend.request.body).toEqual({ email: EMAIL });
    resend.flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();

    const notice = element.querySelector('ht-alert [role="status"]');
    expect(notice?.textContent).toContain(CODE_STEP_TEXT.resent(EMAIL));
    await enterCode('654321');
    await submitForm();
    expect(http.expectOne(ACCEPT_URL).request.body).toMatchObject({ email: EMAIL, code: '654321' });
  });

  it('F-18 AC-2 @BKG-AUTH-002: a new code without a valid e-mail sends nothing and shows the e-mail error', async () => {
    await open();
    await type(ACCOUNT_FIELD_TEXT.email, 'reception@mail');
    await sendNewCode();
    http.expectNone('/auth/invitations/code');
    expect(readAlerts()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
  });

  it('F-18 AC-2: a failed request says so in an alert over the form and keeps the values', async () => {
    await open();
    await typeForm();
    await submitForm();
    http.expectOne(ACCEPT_URL).flush(null, { status: 500, statusText: 'Error' });
    await harness.fixture.whenStable();

    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain(
      INVITATION_TEXT.failedTitle
    );
    expect(findInput(ACCOUNT_FIELD_TEXT.email).value).toBe(EMAIL);
    expect(findSubmit().disabled).toBe(false);
  });

  it('F-18 AC-1: the main action is busy and sends nothing twice while the request runs', async () => {
    await open();
    await typeForm();
    await submitForm();
    await submitForm();
    expect(findSubmit().getAttribute('aria-busy')).toBe('true');
    http.expectOne(ACCEPT_URL);
  });

  it('F-18 AC-1: the code hint says the letter of the invitation', async () => {
    await open();
    expect(element.querySelector('ht-code-field p')?.textContent).toBe(
      INVITATION_FORM_TEXT.codeHint
    );
  });

  it('F-18 AC-3: the column is at most one narrow column wide, so it never overflows a phone', async () => {
    await open();
    expect(element.querySelector('section')?.classList.contains('max-w-md')).toBe(true);
    expect(element.querySelector('section')?.classList.contains('w-full')).toBe(true);
  });

  it('F-18 AC-1: a signed-in user who opens /invitation is led to their area', async () => {
    TestBed.inject(SessionService).start(buildSession({}));
    await open();
    expect(TestBed.inject(Router).url).toBe('/profile');
  });
});
