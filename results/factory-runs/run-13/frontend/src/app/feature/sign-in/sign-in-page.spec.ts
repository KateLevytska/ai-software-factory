import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { authGuard, guestGuard, roleGuard } from '@core/auth/role.guard';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { UserRole } from '@core/auth/user-role.enum';
import { AppRoute } from '@core/routing/app-route.enum';
import { Role } from '@shared/api/generated/api-models';
import { SignInPage } from './sign-in-page';

@Component({ template: '<p>Область</p>' })
class Area {}

/** The routes the page leads to, behind the app's own guards. */
const ROUTES: Routes = [
  { path: AppRoute.Login, canActivate: [guestGuard], component: SignInPage },
  { path: AppRoute.Profile, canActivate: [authGuard], component: Area },
  { path: AppRoute.Reception, canActivate: [roleGuard(UserRole.Receptionist)], component: Area },
  { path: AppRoute.AdminHotels, canActivate: [roleGuard(UserRole.Admin)], component: Area },
];
const CREDENTIALS = { email: 'guest@hotel.ua', password: 'Hotel#2026' };

describe('SignInPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let element: HTMLElement;

  const open = async (url = '/login') => {
    harness = await RouterTestingHarness.create(url);
    element = harness.fixture.nativeElement;
    await harness.fixture.whenStable();
  };
  const findField = (tag: string) => element.querySelector(`${tag} input`) as HTMLInputElement;
  const submitButton = () => element.querySelector('button[type="submit"]') as HTMLButtonElement;
  /** Types and stays in the field: a field is touched when changed, not only when left (DEF-FLD-10). */
  const type = async (tag: string, value: string) => {
    findField(tag).focus();
    findField(tag).value = value;
    findField(tag).dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };
  const typeCredentials = async (values = CREDENTIALS) => {
    await type('ht-text-field', values.email);
    await type('ht-password-field', values.password);
  };
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
  };
  const readAlertText = () => element.querySelector('ht-alert [role="alert"]')?.textContent ?? '';

  beforeEach(() => {
    clearStoredSession();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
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

  it.each([
    [Role.Customer, '/profile'],
    [Role.Receptionist, '/reception'],
    [Role.Admin, '/admin/hotels'],
  ])(
    'F-14 AC-1: signs a %s in and lands on %s, the request holding only the e-mail and the password @BKG-AUTH-001',
    async (role, landing) => {
      await open();
      await typeCredentials();
      await submitForm();

      const request = http.expectOne('/auth/sign-in');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(CREDENTIALS);
      request.flush(buildSession({}, role));
      await harness.fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe(landing);
    }
  );

  it('F-14 AC-1: lands on the return path when the role may open it', async () => {
    await open('/login?returnUrl=%2Fprofile');
    await typeCredentials();
    await submitForm();
    http.expectOne('/auth/sign-in').flush(buildSession({}, Role.Customer));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/profile');
  });

  it('F-14 AC-1: lands on the area of the role when the role may not open the return path', async () => {
    await open('/login?returnUrl=%2Fadmin%2Fhotels');
    await typeCredentials();
    await submitForm();
    http.expectOne('/auth/sign-in').flush(buildSession({}, Role.Receptionist));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/reception');
  });

  it('F-14 AC-2 @BKG-AUTH-002 @BKG-AUTH-003: a malformed e-mail or password shows both errors while typing, sends no request and leaves the action disabled', async () => {
    await open();
    await typeCredentials({ email: 'guest@hotel', password: 'password1' });
    expect(submitButton().disabled).toBe(true);
    const errors = Array.from(element.querySelectorAll('p[role="alert"]')).map(error =>
      error.textContent?.trim()
    );
    expect(errors[0]).toContain('e-mail');
    expect(errors[1]).toContain('Пароль');
    await submitForm();
    http.expectNone('/auth/sign-in');
  });

  it('F-14 AC-3: a 401 shows one message that does not name the wrong field, with the attempts left, and keeps the values', async () => {
    await open();
    await typeCredentials();
    await submitForm();
    http.expectOne('/auth/sign-in').flush(
      {
        title: 'Unauthorized',
        status: 401,
        detail: 'Wrong e-mail or password. 3 attempts left.',
      },
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: new HttpHeaders({ 'X-Sign-In-Attempts-Left': '3' }),
      }
    );
    await harness.fixture.whenStable();

    expect(readAlertText()).toContain('Невірна пошта або пароль');
    expect(readAlertText()).toContain('Залишилось спроб: 3');
    expect(readAlertText()).not.toContain('Wrong e-mail');
    expect(findField('ht-text-field').value).toBe(CREDENTIALS.email);
    expect(submitButton().disabled).toBe(false);
  });

  it('F-14 AC-3: a 429 shows how many minutes sign-in is locked', async () => {
    await open();
    await typeCredentials();
    await submitForm();
    http.expectOne('/auth/sign-in').flush(
      { title: 'Too many requests', status: 429 },
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: new HttpHeaders({ 'Retry-After': '600' }),
      }
    );
    await harness.fixture.whenStable();

    expect(readAlertText()).toContain('Вхід тимчасово заблоковано');
    expect(readAlertText()).toContain('через 10 хв.');
  });

  it('F-14 AC-3: a failed request shows a message, keeps the values and lets the person try again', async () => {
    await open();
    await typeCredentials();
    await submitForm();
    http.expectOne('/auth/sign-in').error(new ProgressEvent('error'), { status: 0 });
    await harness.fixture.whenStable();

    expect(readAlertText()).toContain('Не вдалося увійти');
    expect(readAlertText()).toContain('введені дані збережено');
    expect(findField('ht-text-field').value).toBe(CREDENTIALS.email);
    expect(findField('ht-password-field').value).toBe(CREDENTIALS.password);
    expect(submitButton().disabled).toBe(false);

    await submitForm();
    http.expectOne('/auth/sign-in').flush(buildSession());
  });

  it('F-14 AC-3: the action is busy while the request runs and a second press sends nothing', async () => {
    await open();
    await typeCredentials();
    await submitForm();
    expect(submitButton().getAttribute('aria-busy')).toBe('true');
    expect(submitButton().disabled).toBe(true);
    await submitForm();
    http.expectOne('/auth/sign-in').flush(buildSession());
    await harness.fixture.whenStable();
  });

  it('F-14 AC-4: has no header and no footer, one h1 and the links to registration, the password reset and the invitation', async () => {
    await open();
    expect(element.querySelector('header ht-brand-logo, ht-header, ht-footer, footer')).toBeNull();
    expect(element.querySelectorAll('h1')).toHaveLength(1);
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('З поверненням');
    const hrefs = Array.from(element.querySelectorAll('ht-link a')).map(link =>
      link.getAttribute('href')
    );
    expect(hrefs).toEqual(['/password-reset', '/register', '/invitation']);
  });

  it('F-14 AC-4: the e-mail label and the password frame set their own white surface as the design (D-14), so the words in the empty fields never lie on the scrim', async () => {
    await open();
    const emailFrame = element.querySelector('ht-text-field label') as HTMLElement;
    const passwordFrame = element.querySelector('ht-password-field label > span') as HTMLElement;
    for (const frame of [emailFrame, passwordFrame])
      for (const name of ['rounded-control', 'bg-canvas', 'on-canvas'])
        expect(frame.classList.contains(name)).toBe(true);
    expect(emailFrame.querySelector('span[aria-hidden="true"]')?.textContent).toBe(
      'Електронна пошта'
    );
    expect(passwordFrame.querySelector('span.absolute')?.textContent).toBe('Пароль');
  });

  it('F-14 AC-5: keeps the column inside the page — the full width of a phone, at most 28 rem — so nothing is wider than the screen', async () => {
    await open();
    const column = element.querySelector('section') as HTMLElement;
    expect(column.classList.contains('w-full')).toBe(true);
    expect(column.classList.contains('max-w-md')).toBe(true);
    expect(element.querySelector('[class*="w-["]')).toBeNull();
  });

  const CODE = '123456';
  /** Signs in with right credentials; the API answers 403 and the page shows the code step. */
  const signInUnconfirmed = async (url = '/login') => {
    await open(url);
    await typeCredentials();
    await submitForm();
    http.expectOne('/auth/sign-in').flush(null, { status: 403, statusText: 'Forbidden' });
    await harness.fixture.whenStable();
  };
  const enterCode = async (code: string) => {
    const first = element.querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };

  it('F-16 AC-5: opens the code step of the registration, saying the e-mail waits for its code, with no alert of a failure', async () => {
    await signInUnconfirmed();
    expect(element.querySelector('h1')?.textContent).toBe('Підтвердіть пошту');
    expect(element.querySelector('ht-email-code-form')).not.toBeNull();
    expect(element.querySelector('ht-sign-in-form')).toBeNull();
    expect(element.querySelector('ht-alert [role="status"]')?.textContent).toContain(
      'Пошту ще не підтверджено'
    );
    expect(element.querySelector('ht-code-field p')?.textContent).toContain(CREDENTIALS.email);
  });

  it('F-16 AC-5: the right code confirms the e-mail and signs in, landing on the area of the role', async () => {
    await signInUnconfirmed();
    await enterCode(CODE);
    await submitForm();
    const confirmation = http.expectOne('/auth/registrations/confirm');
    expect(confirmation.request.body).toEqual({ email: CREDENTIALS.email, code: CODE });
    confirmation.flush(buildSession({}, Role.Customer));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/profile');
  });

  it('F-16 AC-4: a wrong code (422) is refused at the code and a new code is asked for by «Повторити»', async () => {
    await signInUnconfirmed();
    await enterCode('000000');
    await submitForm();
    http
      .expectOne('/auth/registrations/confirm')
      .flush(
        { title: 'Unprocessable', status: 422, errors: [{ field: 'code', message: 'wrong' }] },
        { status: 422, statusText: 'Unprocessable' }
      );
    await harness.fixture.whenStable();
    expect(element.querySelector('ht-code-field p[role="alert"]')?.textContent).toContain(
      'невірний або застарілий'
    );

    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    const resend = http.expectOne('/auth/registrations/code');
    expect(resend.request.body).toEqual({ email: CREDENTIALS.email });
    resend.flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();
    expect(element.querySelector('ht-alert [role="status"]')?.textContent).toContain(
      CREDENTIALS.email
    );
  });

  it('F-16 AC-5: «Назад до входу» shows the sign-in form again and no alert', async () => {
    await signInUnconfirmed();
    (element.querySelector('ht-link a') as HTMLAnchorElement).click();
    await harness.fixture.whenStable();
    expect(element.querySelector('h1')?.textContent).toBe('З поверненням');
    expect(element.querySelector('ht-sign-in-form')).not.toBeNull();
    expect(element.querySelector('ht-email-code-form')).toBeNull();
    expect(element.querySelector('ht-alert')).toBeNull();
  });

  it('F-16 AC-1: the link to registration carries the return path', async () => {
    await open('/login?returnUrl=%2Fprofile');
    const hrefs = Array.from(element.querySelectorAll('ht-link a')).map(link =>
      link.getAttribute('href')
    );
    expect(hrefs[1]).toBe('/register?returnUrl=%2Fprofile');
  });
});
