import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { authGuard } from '@core/auth/role.guard';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { errorInterceptor } from '@core/http/error.interceptor';
import { AppRoute } from '@core/routing/app-route.enum';
import { Role, type Profile } from '@shared/api/generated/api-models';
import { ProfileService } from '@shared/services/profile-service/profile-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { installPhotoEncoder } from '@shared/testing/install-photo-encoder';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { PHOTO_TEXT } from '@shared/models/photo-text.constants';
import { EMAIL_CHANGE_CODE_FORM_TEXT } from './models/email-change-code-form.constants';
import { EMAIL_CHANGE_FORM_TEXT } from './models/email-change-form.constants';
import { PASSWORD_CHANGE_FORM_TEXT } from './models/password-change-form.constants';
import { PROFILE_FORM_TEXT } from './models/profile-form.constants';
import { PROFILE_TEXT } from './models/profile.constants';
import { ProfilePage } from './profile-page';

const PROFILE: Profile = {
  id: 'u-1',
  role: Role.Customer,
  firstName: 'Олена',
  lastName: 'Іваненко',
  email: 'olena@mail.com',
  emailConfirmed: true,
  phone: '+380501234567',
};
const PHOTO = { id: 'p-1', small: '/p/1/s.webp', medium: '/p/1/m.webp', large: '/p/1/l.webp' };
const buildProblem = (status: number, field?: string) => ({
  body: {
    title: 'Problem',
    status,
    detail: 'English detail',
    errors: field ? [{ field, message: 'English message' }] : [],
  },
  init: { status, statusText: 'Problem' },
});

describe('ProfilePage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let element: HTMLElement;

  /** Opens the page; its read of `GET /me` is answered by `reply` (the profile unless told otherwise). */
  const open = async (
    reply: (request: TestRequest) => void = request => request.flush(PROFILE)
  ) => {
    const created = RouterTestingHarness.create('/profile');
    let request!: TestRequest;
    await vi.waitFor(() => (request = http.expectOne('/me')));
    reply(request);
    harness = await created;
    element = harness.fixture.nativeElement;
    answerBookings();
    await harness.fixture.whenStable();
  };
  /** The customer's bookings section reads its own list (F-25 has its own spec); here it is answered empty so these tests stay on the profile. */
  const answerBookings = () =>
    http
      .match(request => request.url === '/bookings')
      .forEach(request => request.flush({ items: [], total: 0, page: 0, size: 10 }));
  const openWith = (profile: Profile) => open(request => request.flush(profile));
  const waitForStable = () => harness.fixture.whenStable();
  /** Lets what a press started run and draws it; `waitForStable` would wait for a request nobody has answered yet. */
  const refresh = async () => {
    await new Promise(done => setTimeout(done));
    harness.fixture.detectChanges();
  };
  const findInput = (name: string, root: ParentNode = element) =>
    root.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
  const type = async (name: string, value: string, root: ParentNode = element) => {
    const input = findInput(name, root);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await waitForStable();
  };
  const findButton = (label: string, root: ParentNode = element) =>
    Array.from(root.querySelectorAll('button')).find(
      button => button.getAttribute('aria-label') === label || button.textContent?.trim() === label
    ) as HTMLButtonElement;
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await refresh();
  };
  const readAlerts = (root: ParentNode = element) =>
    Array.from(root.querySelectorAll('p[role="alert"]'))
      .map(alert => alert.textContent?.trim())
      .filter(Boolean);
  const choosePhoto = async (file: File) => {
    const input = element.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await refresh();
  };
  const readCardTitle = () => element.querySelector('h2')?.textContent?.replace(/\s+/g, ' ').trim();

  beforeEach(() => {
    clearStoredSession();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter(
          [{ path: AppRoute.Profile, canActivate: [authGuard], component: ProfilePage }],
          withComponentInputBinding()
        ),
        MessageService,
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).start(buildSession());
  });

  afterEach(() => {
    answerBookings();
    http.verify();
    clearStoredSession();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('F-23 AC-1: shows a customer their initials, name with the role, confirmed e-mail and phone', async () => {
    await open();
    expect(element.querySelector('h1')?.textContent).toBe(PROFILE_TEXT.title);
    expect(readCardTitle()).toBe('Олена Іваненко (Клієнт)');
    expect(element.textContent).toContain('ОІ');
    expect(element.textContent).toContain('olena@mail.com');
    expect(element.textContent).toContain(PROFILE_TEXT.emailConfirmed);
    expect(findInput(PROFILE_FORM_TEXT.phone).value).toBe('+380501234567');
  });

  it('F-23 AC-1: shows a receptionist their photo, the role and an e-mail not yet confirmed, and asks nothing about bookings', async () => {
    await openWith({
      ...PROFILE,
      role: Role.Receptionist,
      emailConfirmed: false,
      phone: null,
      photo: PHOTO,
    });
    expect(readCardTitle()).toBe('Олена Іваненко (Рецепціоніст)');
    expect(element.querySelector('img[src*="/p/1/l.webp"]')).not.toBeNull();
    expect(element.textContent).toContain(PROFILE_TEXT.emailNotConfirmed);
    expect(findInput(PROFILE_FORM_TEXT.phone).value).toBe('');
    expect(element.textContent).toContain(PROFILE_TEXT.staffLead);
    http.expectNone(request => request.url.startsWith('/bookings'));
  });

  it('F-23 AC-1: says in its own words that the profile could not be read, and reads again on «Повторити»', async () => {
    const failure = buildProblem(500);
    await open(request => request.flush(failure.body, failure.init));
    expect(element.textContent).toContain(PROFILE_TEXT.loadFailedTitle);
    expect(element.textContent).not.toContain('English detail');

    findButton(PROFILE_TEXT.retry).click();
    await refresh();
    http.expectOne('/me').flush(PROFILE);
    await waitForStable();
    expect(readCardTitle()).toBe('Олена Іваненко (Клієнт)');
  });

  it('F-23 AC-2: saves the names and the phone together, shows the answer and tells the header the new name @BKG-AUTH-001', async () => {
    await open();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'showSuccess');
    await type("Ім'я", 'Марія');
    await type(PROFILE_FORM_TEXT.phone, '+380671234567');
    await submitForm();

    const save = http.expectOne('/me');
    expect(save.request.method).toBe('PUT');
    expect(save.request.body).toEqual({
      firstName: 'Марія',
      lastName: 'Іваненко',
      phone: '+380671234567',
    });
    save.flush({ ...PROFILE, firstName: 'Марія', phone: '+380671234567' });
    await waitForStable();

    expect(readCardTitle()).toBe('Марія Іваненко (Клієнт)');
    expect(TestBed.inject(ProfileService).saved()?.firstName).toBe('Марія');
    expect(toast).toHaveBeenCalledWith(PROFILE_TEXT.saved, { detail: PROFILE_TEXT.savedDetail });
  });

  it('F-23 AC-2: a phone outside its format shows its error, disables «Зберегти» and sends no request', async () => {
    await open();
    await type(PROFILE_FORM_TEXT.phone, '0501234567');
    await submitForm();
    expect(readAlerts()).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]]);
    expect(findButton(PROFILE_FORM_TEXT.submit).disabled).toBe(true);
  });

  it("F-23 AC-2: shows the field the server refused in the app's words, and clears it once the value changes", async () => {
    await open();
    await type(PROFILE_FORM_TEXT.phone, '+380671234567');
    await submitForm();
    const refusal = buildProblem(422, 'phone');
    http.expectOne('/me').flush(refusal.body, refusal.init);
    await waitForStable();
    expect(readAlerts()).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]]);

    await type(PROFILE_FORM_TEXT.phone, '+380671234568');
    expect(readAlerts()).toEqual([]);
  });

  it('F-23 AC-3: a file of another type is refused at the photo with the allowed types, and nothing is sent', async () => {
    await open();
    await choosePhoto(new File(['gif'], 'me.gif', { type: 'image/gif' }));
    expect(readAlerts()).toEqual([PHOTO_TEXT.wrongType('JPG, PNG або WebP')]);
  });

  it('F-23 AC-3: compresses a photo, replaces the former one and shows the new one', async () => {
    await open();
    installPhotoEncoder(100);
    await choosePhoto(new File([new Uint8Array(5000)], 'me.png', { type: 'image/png' }));
    await vi.waitFor(() => http.expectOne('/me/photo').flush({ ...PROFILE, photo: PHOTO }));
    await waitForStable();
    expect(element.querySelector('img[src*="/p/1/l.webp"]')).not.toBeNull();
    expect(readAlerts()).toEqual([]);
  });

  it('F-23 AC-3: a photo one byte above the limit shows the limit at the photo, sends nothing and keeps the initials', async () => {
    await open();
    installPhotoEncoder(100);
    await choosePhoto(
      new File([new Uint8Array(PRODUCT_CONFIG.photos.maxUploadBytes + 1)], 'big.png', {
        type: 'image/png',
      })
    );
    expect(readAlerts()).toEqual([PHOTO_TEXT.tooLarge('2 МБ')]);
    http.expectNone('/me/photo');
    expect(element.querySelector('img[src*="/p/1/l.webp"]')).toBeNull();
  });

  it('F-23 AC-3: a photo of exactly the limit is accepted, compressed and sent', async () => {
    await open();
    installPhotoEncoder(100);
    await choosePhoto(
      new File([new Uint8Array(PRODUCT_CONFIG.photos.maxUploadBytes)], 'edge.png', {
        type: 'image/png',
      })
    );
    await vi.waitFor(() => http.expectOne('/me/photo').flush({ ...PROFILE, photo: PHOTO }));
    await waitForStable();
    expect(readAlerts()).toEqual([]);
    expect(element.querySelector('img[src*="/p/1/l.webp"]')).not.toBeNull();
  });

  it('F-23 AC-3: the reason of a refused photo goes once a photo within the limit is chosen', async () => {
    await open();
    installPhotoEncoder(100);
    await choosePhoto(
      new File([new Uint8Array(PRODUCT_CONFIG.photos.maxUploadBytes + 1)], 'big.png', {
        type: 'image/png',
      })
    );
    expect(readAlerts()).toHaveLength(1);

    await choosePhoto(new File([new Uint8Array(5000)], 'me.png', { type: 'image/png' }));
    await vi.waitFor(() => http.expectOne('/me/photo').flush({ ...PROFILE, photo: PHOTO }));
    await waitForStable();
    expect(readAlerts()).toEqual([]);
  });

  it('F-23 AC-3: shows the type reason when the server judges the content another type (422)', async () => {
    await open();
    installPhotoEncoder(100);
    await choosePhoto(new File([new Uint8Array(5000)], 'fake.png', { type: 'image/png' }));
    const refusal = buildProblem(422, 'photo');
    await vi.waitFor(() => http.expectOne('/me/photo').flush(refusal.body, refusal.init));
    await waitForStable();
    expect(readAlerts()).toEqual([PHOTO_TEXT.wrongType('JPG, PNG або WebP')]);
  });

  const openPasswordDialog = async () => {
    findButton('Змінити пароль').click();
    await waitForStable();
    return document.body.querySelector('[role="dialog"]') as HTMLElement;
  };
  const typePasswordDialog = async (dialog: ParentNode, current = 'Hotel#2026') => {
    await type(PASSWORD_CHANGE_FORM_TEXT.currentPassword, current, dialog);
    await type(PASSWORD_CHANGE_FORM_TEXT.newPassword, 'Hotel#2027', dialog);
    await type('Повторіть пароль', 'Hotel#2027', dialog);
  };

  it('F-23 AC-4: changes the password with the current one, a new one and its confirmation, then closes and says so @BKG-AUTH-003', async () => {
    await open();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'showSuccess');
    const dialog = await openPasswordDialog();
    await typePasswordDialog(dialog);
    findButton(PASSWORD_CHANGE_FORM_TEXT.submit, dialog).click();
    await refresh();

    const change = http.expectOne('/me/password');
    expect(change.request.method).toBe('PUT');
    expect(change.request.body).toEqual({ currentPassword: 'Hotel#2026', password: 'Hotel#2027' });
    change.flush(null, { status: 204, statusText: 'No Content' });
    await waitForStable();

    expect(toast).toHaveBeenCalledWith(PROFILE_TEXT.passwordChanged, {
      detail: PROFILE_TEXT.passwordChangedDetail,
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it('F-23 AC-4: a wrong current password is shown at its field and the dialog stays open', async () => {
    await open();
    const dialog = await openPasswordDialog();
    await typePasswordDialog(dialog, 'Wrong#2026');
    findButton(PASSWORD_CHANGE_FORM_TEXT.submit, dialog).click();
    await refresh();
    const refusal = buildProblem(422, 'currentPassword');
    http.expectOne('/me/password').flush(refusal.body, refusal.init);
    await waitForStable();

    expect(readAlerts(dialog)).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.CurrentPasswordWrong]]);
    expect(findInput(PASSWORD_CHANGE_FORM_TEXT.currentPassword, dialog)).not.toBeNull();
  });

  it('F-23 AC-4: closing the dialog changes nothing', async () => {
    await open();
    const dialog = await openPasswordDialog();
    findButton(PASSWORD_CHANGE_FORM_TEXT.cancel, dialog).click();
    await waitForStable();
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it("F-23 AC-2: a failed save that names no field is a toast in the page's own words, not an alert in the form", async () => {
    await open();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'showError');
    await type("Ім'я", 'Марія');
    await submitForm();
    const failure = buildProblem(500);
    http.expectOne('/me').flush(failure.body, failure.init);
    await waitForStable();

    expect(toast).toHaveBeenCalledWith(PROFILE_TEXT.saveFailed);
    expect(readAlerts()).toEqual([]);
    expect(element.textContent).not.toContain('English detail');
  });

  it('F-23 AC-4: a failed change of the password that names no field is a toast, and the dialog stays', async () => {
    await open();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'showError');
    const dialog = await openPasswordDialog();
    await typePasswordDialog(dialog);
    findButton(PASSWORD_CHANGE_FORM_TEXT.submit, dialog).click();
    await refresh();
    const failure = buildProblem(500);
    http.expectOne('/me/password').flush(failure.body, failure.init);
    await waitForStable();

    expect(toast).toHaveBeenCalledWith(PASSWORD_CHANGE_FORM_TEXT.failed);
    expect(readAlerts(dialog)).toEqual([]);
    expect(findInput(PASSWORD_CHANGE_FORM_TEXT.currentPassword, dialog)).not.toBeNull();
  });

  it("F-23 AC-4: after a failed save, a failed change of the password toasts the password's own text, not the save's again", async () => {
    await open();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'showError');
    await type("Ім'я", 'Марія');
    await submitForm();
    const saveFailure = buildProblem(500);
    http.expectOne('/me').flush(saveFailure.body, saveFailure.init);
    await waitForStable();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenLastCalledWith(PROFILE_TEXT.saveFailed);

    const dialog = await openPasswordDialog();
    await typePasswordDialog(dialog);
    findButton(PASSWORD_CHANGE_FORM_TEXT.submit, dialog).click();
    await refresh();
    const passwordFailure = buildProblem(500);
    http.expectOne('/me/password').flush(passwordFailure.body, passwordFailure.init);
    await waitForStable();

    expect(toast).toHaveBeenCalledTimes(2);
    expect(toast).toHaveBeenLastCalledWith(PASSWORD_CHANGE_FORM_TEXT.failed);
  });

  it('F-23 AC-4: a reopened dialog is empty and shows no error of the earlier try', async () => {
    await open();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'showError');
    const dialog = await openPasswordDialog();
    await typePasswordDialog(dialog, 'Wrong#2026');
    findButton(PASSWORD_CHANGE_FORM_TEXT.submit, dialog).click();
    await refresh();
    const refusal = buildProblem(422, 'currentPassword');
    http.expectOne('/me/password').flush(refusal.body, refusal.init);
    await waitForStable();
    findButton(PASSWORD_CHANGE_FORM_TEXT.cancel, dialog).click();
    await waitForStable();

    const reopened = await openPasswordDialog();
    expect(findInput(PASSWORD_CHANGE_FORM_TEXT.currentPassword, reopened).value).toBe('');
    expect(readAlerts(reopened)).toEqual([]);
    expect(toast).not.toHaveBeenCalled();
  });

  const openEmailDialog = async () => {
    findButton(PROFILE_TEXT.changeEmailAria).click();
    await waitForStable();
    return document.body.querySelector('[role="dialog"]') as HTMLElement;
  };
  const sendNewEmail = async (dialog: ParentNode, email: string) => {
    await type(EMAIL_CHANGE_FORM_TEXT.emailLabel, email, dialog);
    findButton(EMAIL_CHANGE_FORM_TEXT.submit, dialog).click();
    await refresh();
  };
  /** Answers the request for a code: sent (204), or refused at `field` with `status`. */
  const answerCodeRequest = async (refusal?: { field: string; status: number }) => {
    const request = http.expectOne('/me/email-change');
    if (refusal) {
      const problem = buildProblem(refusal.status, refusal.field);
      request.flush(problem.body, problem.init);
    } else request.flush(null, { status: 204, statusText: 'No Content' });
    await refresh();
  };
  const findDialog = () => document.body.querySelector('[role="dialog"]') as HTMLElement;
  const typeCode = async (code: string) => {
    const first = document.body.querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await waitForStable();
  };
  const CODE = '123456'.slice(0, PRODUCT_CONFIG.accounts.confirmationCodeDigits);
  const NEW_EMAIL = 'olena.new@mail.com';

  it('F-24 AC-2: a malformed new e-mail shows its error at the field and sends no request @BKG-AUTH-002', async () => {
    await open();
    const dialog = await openEmailDialog();
    await sendNewEmail(dialog, 'olena@mail');
    http.expectNone('/me/email-change');
    expect(readAlerts(dialog)).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]]);
    expect(findButton(EMAIL_CHANGE_FORM_TEXT.submit, dialog).disabled).toBe(true);
  });

  it('F-24 AC-2: an e-mail that has an account shows the reason at the field, and the former e-mail stays @BKG-AUTH-002', async () => {
    await open();
    const dialog = await openEmailDialog();
    await sendNewEmail(dialog, NEW_EMAIL);
    await answerCodeRequest({ field: 'email', status: 409 });
    expect(readAlerts(dialog)).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailChangeTaken]]);
    expect(dialog.textContent).toContain('На цю пошту вже є обліковий запис — вкажіть іншу');
    expect(dialog.textContent).not.toContain('English message');
    expect(element.textContent).toContain(PROFILE.email);
    await type(EMAIL_CHANGE_FORM_TEXT.emailLabel, 'other@mail.com', dialog);
    expect(readAlerts(dialog)).toEqual([]);
  });

  it('F-24 AC-1: with the right code the profile and the user menu show the new e-mail, and a toast says so @BKG-AUTH-001', async () => {
    await open();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'showSuccess');
    const profiles = TestBed.inject(ProfileService);
    const dialog = await openEmailDialog();
    await sendNewEmail(dialog, NEW_EMAIL);
    await answerCodeRequest();
    expect(document.body.textContent).toContain(CODE_STEP_TEXT.hint(NEW_EMAIL));
    expect(profiles.saved()).toBeNull();

    await typeCode(CODE);
    findButton(EMAIL_CHANGE_CODE_FORM_TEXT.submit, findDialog()).click();
    await refresh();
    const confirm = http.expectOne('/me/email-change/confirm');
    expect(confirm.request.body).toEqual({ code: CODE });
    confirm.flush({ ...PROFILE, email: NEW_EMAIL });
    await waitForStable();

    expect(element.textContent).toContain(NEW_EMAIL);
    expect(element.textContent).not.toContain(PROFILE.email);
    expect(profiles.saved()?.email).toBe(NEW_EMAIL);
    expect(toast).toHaveBeenCalledWith(PROFILE_TEXT.emailChanged, {
      detail: PROFILE_TEXT.emailChangedDetail(NEW_EMAIL),
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it('F-24 AC-2: a wrong or expired code shows the reason at the code, and the former e-mail stays', async () => {
    await open();
    const dialog = await openEmailDialog();
    await sendNewEmail(dialog, NEW_EMAIL);
    await answerCodeRequest();
    await typeCode(CODE);
    findButton(EMAIL_CHANGE_CODE_FORM_TEXT.submit, findDialog()).click();
    await refresh();
    const refusal = buildProblem(422, 'code');
    http.expectOne('/me/email-change/confirm').flush(refusal.body, refusal.init);
    await waitForStable();

    const code = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(readAlerts(code)).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]]);
    expect(element.textContent).toContain(PROFILE.email);
    expect(element.textContent).not.toContain(NEW_EMAIL);
  });

  it('F-24 AC-3: a new code goes to the e-mail entered and the step says so', async () => {
    await open();
    const dialog = await openEmailDialog();
    await sendNewEmail(dialog, NEW_EMAIL);
    await answerCodeRequest();
    (document.body.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    await refresh();
    const again = http.expectOne('/me/email-change');
    expect(again.request.body).toEqual({ email: NEW_EMAIL });
    again.flush(null, { status: 204, statusText: 'No Content' });
    await waitForStable();
    expect(document.body.textContent).toContain(CODE_STEP_TEXT.resent(NEW_EMAIL));
  });

  it('F-24 AC-3: closing the dialog changes nothing and a reopened one is empty', async () => {
    await open();
    const dialog = await openEmailDialog();
    await type(EMAIL_CHANGE_FORM_TEXT.emailLabel, NEW_EMAIL, dialog);
    findButton(EMAIL_CHANGE_FORM_TEXT.cancel, dialog).click();
    await waitForStable();
    http.expectNone(request => request.url.startsWith('/me/email-change'));
    expect(element.textContent).toContain(PROFILE.email);

    const reopened = await openEmailDialog();
    expect(findInput(EMAIL_CHANGE_FORM_TEXT.emailLabel, reopened).value).toBe('');
  });

  it('F-24 AC-3: a new attempt starts without what the earlier one said of a new code', async () => {
    await open();
    const dialog = await openEmailDialog();
    await sendNewEmail(dialog, NEW_EMAIL);
    await answerCodeRequest();
    (document.body.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    await refresh();
    http.expectOne('/me/email-change').flush(null, { status: 204, statusText: 'No Content' });
    await waitForStable();
    expect(document.body.textContent).toContain(CODE_STEP_TEXT.resent(NEW_EMAIL));
    findButton(EMAIL_CHANGE_CODE_FORM_TEXT.cancel, findDialog()).click();
    await waitForStable();

    const other = 'other@mail.com';
    await sendNewEmail(await openEmailDialog(), other);
    await answerCodeRequest();
    expect(document.body.textContent).toContain(CODE_STEP_TEXT.hint(other));
    expect(document.body.textContent).not.toContain(CODE_STEP_TEXT.resent(NEW_EMAIL));
    expect(document.body.textContent).not.toContain(CODE_STEP_TEXT.resentTitle);
  });

  it('F-24 AC-3: closing while the code is being sent leaves the dialog closed when the answer comes', async () => {
    await open();
    const dialog = await openEmailDialog();
    await sendNewEmail(dialog, NEW_EMAIL);
    const pending = http.expectOne('/me/email-change');
    findButton(EMAIL_CHANGE_FORM_TEXT.cancel, dialog).click();
    await waitForStable();
    pending.flush(null, { status: 204, statusText: 'No Content' });
    await refresh();
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(element.textContent).toContain(PROFILE.email);

    const reopened = await openEmailDialog();
    expect(findInput(EMAIL_CHANGE_FORM_TEXT.emailLabel, reopened).value).toBe('');
  });

  it('F-23 AC-5: the page holds its content in a column that never exceeds the page width, so it does not scroll sideways', async () => {
    await open();
    const container = element.querySelector('section')?.parentElement as HTMLElement;
    expect(container.className).toContain('max-w-7xl');
    expect(container.className).toContain('w-full');
  });
});
