import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { BookingStatus, DeskAction, Role } from '@shared/api/generated/api-models';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { CONFIRM_DIALOG_TEXT } from '@shared/ui/confirm-dialog/confirm-dialog.constants';
import { ReceptionCard } from './components/reception-card/reception-card';
import { ANSWER_DONE, ANSWER_TEXT, CONFIRMATION_WORDS } from './models/answer.constants';
import { DeskEndpoint } from './models/desk-endpoint.enum';
import { REJECT_REASON_FORM_TEXT } from './models/reject-reason-form.constants';
import { buildDeskBooking, buildDeskHotels, buildDeskPage } from './testing/build-desk-booking';
import { ReceptionPage } from './reception-page';

class FakeToast {
  readonly successes: { summary: string; detail?: string }[] = [];
  readonly errors: { summary: string; detail?: string }[] = [];
  showSuccess(summary: string, options: { detail?: string } = {}): void {
    this.successes.push({ summary, ...options });
  }
  showError(summary: string, options: { detail?: string } = {}): void {
    this.errors.push({ summary, ...options });
  }
}

const BOOKING = '/desk/bookings/b-1';
const buildProblem = (status: number, rule?: string, errors?: unknown[]) => ({
  type: 'about:blank',
  title: 'Problem',
  status,
  detail: 'English detail',
  ...(rule ? { rule } : {}),
  ...(errors ? { errors } : {}),
});

describe('ReceptionPage answers', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let toast: FakeToast;

  const isList = (request: { url: string }): boolean => request.url === DeskEndpoint.Bookings;
  const isHotels = (request: { url: string }): boolean => request.url === DeskEndpoint.Hotels;
  const waitUntilSettled = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  };
  const findButton = (root: ParentNode, name: string): HTMLButtonElement | undefined =>
    [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === name);
  const readDialog = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');

  /** The page with one booking in the given state, the way the list shows it. */
  async function openWith(status: BookingStatus, actions: DeskAction[]) {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/reception', ReceptionPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.match(isHotels).forEach(request => request.flush(buildDeskHotels()));
    http.expectOne(isList).flush(buildDeskPage([buildDeskBooking({ status, actions })]));
    await waitUntilSettled();
  }
  async function askFor(action: DeskAction) {
    harness.fixture.debugElement
      .query(By.directive(ReceptionCard))
      .componentInstance.actionRequested.emit({ bookingId: 'b-1', action });
    await waitUntilSettled();
  }
  const type = async (reason: string) => {
    const field = readDialog()!.querySelector('textarea')!;
    field.value = reason;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await waitUntilSettled();
  };
  const readState = (): string => element.querySelector('ht-reception-card')?.textContent ?? '';

  beforeEach(async () => {
    setFakeBrowserApis();
    clearStoredSession();
    toast = new FakeToast();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        { provide: ToastService, useValue: toast },
        provideRouter(
          [{ path: 'reception', component: ReceptionPage }],
          withComponentInputBinding()
        ),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).start(buildSession({}, Role.Receptionist));
  });

  afterEach(() => {
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
    http.match(isHotels).forEach(request => request.flush(buildDeskHotels()));
    http.verify();
  });

  it('F-30 AC-1: a card waiting for the answer offers «Підтвердити», one already confirmed none of the answers @BKG-LC-001', async () => {
    await openWith(BookingStatus.Requested, [
      DeskAction.Confirm,
      DeskAction.RequestCall,
      DeskAction.Reject,
    ]);
    expect(findButton(element, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)).toBeDefined();
    expect(element.textContent).toContain('Ще');
  });

  it('F-30 AC-1: a confirmed booking has no answer to give @BKG-LC-001', async () => {
    await openWith(BookingStatus.Confirmed, [DeskAction.Change, DeskAction.Cancel]);
    expect(findButton(element, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)).toBeUndefined();
    expect(element.textContent).not.toContain('Ще');
  });

  it('F-30 AC-2: asks before confirming, and closing the question sends nothing @BKG-DESK-001', async () => {
    await openWith(BookingStatus.Requested, [DeskAction.Confirm]);

    findButton(element, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)!.click();
    await waitUntilSettled();
    const dialog = readDialog()!;
    expect(dialog.textContent).toContain(CONFIRMATION_WORDS[DeskAction.Confirm].title);
    expect(dialog.textContent).toContain('Олена Іваненко');
    findButton(dialog, CONFIRM_DIALOG_TEXT.cancel)!.click();
    await waitUntilSettled();

    expect(http.match(request => request.method === 'POST')).toHaveLength(0);
    expect(readDialog()).toBeNull();
    expect(readState()).toContain('Очікує підтвердження');
  });

  it('F-30 AC-2: a confirmed question sends the confirmation, shows the new state in words and says so @BKG-LC-001', async () => {
    await openWith(BookingStatus.Requested, [DeskAction.Confirm]);

    findButton(element, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)!.click();
    await waitUntilSettled();
    findButton(readDialog()!, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)!.click();
    const request = http.expectOne(`${BOOKING}/confirm`);
    expect(request.request.method).toBe('POST');
    request.flush(buildDeskBooking({ status: BookingStatus.Confirmed, actions: [] }));
    await waitUntilSettled();

    expect(readState()).toContain('Підтверджено');
    expect(findButton(element, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)).toBeUndefined();
    expect(readDialog()).toBeNull();
    expect(toast.successes).toEqual([
      {
        summary: ANSWER_DONE[DeskAction.Confirm].title,
        detail: 'Клієнт Олена Іваненко отримає сповіщення.',
      },
    ]);
  });

  it('F-30 AC-2: asking for a call asks first, then the card needs a call @BKG-LC-001', async () => {
    await openWith(BookingStatus.Requested, [DeskAction.Confirm, DeskAction.RequestCall]);

    await askFor(DeskAction.RequestCall);
    const dialog = readDialog()!;
    expect(dialog.textContent).toContain(CONFIRMATION_WORDS[DeskAction.RequestCall].title);
    findButton(dialog, CONFIRMATION_WORDS[DeskAction.RequestCall].confirm)!.click();
    http
      .expectOne(`${BOOKING}/request-call`)
      .flush(buildDeskBooking({ status: BookingStatus.NeedsCall, actions: [DeskAction.Confirm] }));
    await waitUntilSettled();

    expect(readState()).toContain('Потрібен дзвінок');
    expect(toast.successes[0]?.summary).toBe(ANSWER_DONE[DeskAction.RequestCall].title);
  });

  it('F-30 AC-3: a rejection is off until a reason is typed, shows its counter and sends the reason @BKG-LC-001', async () => {
    await openWith(BookingStatus.Requested, [DeskAction.Confirm, DeskAction.Reject]);

    await askFor(DeskAction.Reject);
    const dialog = readDialog()!;
    const reject = findButton(dialog, REJECT_REASON_FORM_TEXT.submit)!;
    expect(reject.disabled).toBe(true);
    await type('   ');
    expect(findButton(readDialog()!, REJECT_REASON_FORM_TEXT.submit)!.disabled).toBe(true);
    expect(dialog.textContent).toContain(REJECT_REASON_FORM_TEXT.reasonRequired);

    const reason = ' Немає вільних номерів ';
    await type(reason);
    expect(dialog.textContent).toContain(
      `${reason.length} / ${PRODUCT_CONFIG.fields.longTextMaxLength}`
    );
    findButton(dialog, REJECT_REASON_FORM_TEXT.submit)!.click();
    const request = http.expectOne(`${BOOKING}/reject`);
    expect(request.request.body).toEqual({ reason: 'Немає вільних номерів' });
    request.flush(buildDeskBooking({ status: BookingStatus.Rejected, actions: [] }));
    await waitUntilSettled();

    expect(readState()).toContain('Відхилено');
    expect(readDialog()).toBeNull();
    expect(toast.successes[0]?.summary).toBe(ANSWER_DONE[DeskAction.Reject].title);
  });

  it("F-30 AC-3: a reason the server refuses stays at its field in the app's words, and goes when it is changed", async () => {
    await openWith(BookingStatus.Requested, [DeskAction.Reject]);
    await askFor(DeskAction.Reject);
    await type('Причина');
    findButton(readDialog()!, REJECT_REASON_FORM_TEXT.submit)!.click();

    http
      .expectOne(`${BOOKING}/reject`)
      .flush(
        buildProblem(422, undefined, [{ field: 'reason', message: 'English field message' }]),
        {
          status: 422,
          statusText: 'Unprocessable Entity',
        }
      );
    await waitUntilSettled();

    const dialog = readDialog()!;
    expect(dialog.textContent).toContain(REJECT_REASON_FORM_TEXT.reasonRequired);
    expect(dialog.textContent).not.toContain('English field message');
    expect(toast.errors).toEqual([]);
    await type('Інша причина');
    expect(readDialog()!.textContent).not.toContain(REJECT_REASON_FORM_TEXT.reasonRequired);
  });

  it('F-30 AC-4: a booking someone answered meanwhile (409) says so, closes the question and reads the list again @BKG-LC-001', async () => {
    await openWith(BookingStatus.Requested, [DeskAction.Confirm]);

    findButton(element, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)!.click();
    await waitUntilSettled();
    findButton(readDialog()!, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)!.click();
    http
      .expectOne(`${BOOKING}/confirm`)
      .flush(buildProblem(409, 'BKG-LC-001'), { status: 409, statusText: 'Conflict' });
    await waitUntilSettled();

    expect(toast.errors).toEqual([
      { summary: ANSWER_TEXT.changedTitle, detail: ANSWER_TEXT.changed },
    ]);
    expect(readDialog()).toBeNull();
    http
      .expectOne(isList)
      .flush(buildDeskPage([buildDeskBooking({ status: BookingStatus.Cancelled, actions: [] })]));
    await waitUntilSettled();
    expect(readState()).toContain('Скасовано');
  });

  it("F-30 AC-2: a failed answer says it in the app's words and never the server's @BKG-DESK-001", async () => {
    await openWith(BookingStatus.Requested, [DeskAction.Confirm]);

    findButton(element, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)!.click();
    await waitUntilSettled();
    findButton(readDialog()!, CONFIRMATION_WORDS[DeskAction.Confirm].confirm)!.click();
    http
      .expectOne(`${BOOKING}/confirm`)
      .flush(buildProblem(500), { status: 500, statusText: 'Server Error' });
    await waitUntilSettled();

    expect(toast.errors).toEqual([
      { summary: ANSWER_TEXT.failedTitle, detail: ANSWER_TEXT.failed },
    ]);
    expect(readState()).toContain('Очікує підтвердження');
    expect(http.match(isList)).toHaveLength(0);
  });
});
