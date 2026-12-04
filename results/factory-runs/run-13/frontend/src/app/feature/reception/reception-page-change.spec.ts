import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { BookingStatus, DeskAction, GuestKind, Role } from '@shared/api/generated/api-models';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { ANSWER_TEXT } from './models/answer.constants';
import { DeskEndpoint } from './models/desk-endpoint.enum';
import { buildDeskBooking, buildDeskHotels, buildDeskPage } from './testing/build-desk-booking';
import { ReceptionPage } from './reception-page';

@Component({ template: '' })
class ChangeStub {}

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
const CONFIRMED = [DeskAction.Change, DeskAction.Cancel];

describe('ReceptionPage change and cancel', () => {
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
  const open = async (
    booking = buildDeskBooking({ status: BookingStatus.Confirmed, actions: CONFIRMED })
  ) => {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/reception', ReceptionPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.match(isHotels).forEach(request => request.flush(buildDeskHotels()));
    http.expectOne(isList).flush(buildDeskPage([booking]));
    await waitUntilSettled();
  };
  const askToCancel = async () => {
    findButton(element, COMMON_TEXT.cancel)!.click();
    await waitUntilSettled();
  };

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
          [
            { path: 'reception', component: ReceptionPage },
            { path: 'reception/bookings/:bookingId/change', component: ChangeStub },
          ],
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

  it('F-31 AC-1: «Змінити» and «Скасувати» are shown only when the booking’s actions have them @BKG-LC-002', async () => {
    await open();
    expect(findButton(element, COMMON_TEXT.edit)).toBeDefined();
    expect(findButton(element, COMMON_TEXT.cancel)).toBeDefined();
  });

  it('F-31 AC-1: a booking whose actions have neither shows neither @BKG-LC-002', async () => {
    await open(buildDeskBooking({ status: BookingStatus.Confirmed, actions: [] }));
    expect(findButton(element, COMMON_TEXT.edit)).toBeUndefined();
    expect(findButton(element, COMMON_TEXT.cancel)).toBeUndefined();
  });

  it('F-31 AC-2: «Змінити» opens the change form of that booking @BKG-DESK-001', async () => {
    await open();
    findButton(element, COMMON_TEXT.edit)!.click();
    await waitUntilSettled();
    expect(TestBed.inject(Router).url).toBe('/reception/bookings/b-1/change');
  });

  it('F-31 AC-4: asks before cancelling: «Скасувати» in the danger look and «Назад», and «Назад» sends nothing @BKG-LC-002', async () => {
    await open();
    await askToCancel();
    const dialog = readDialog()!;
    expect(dialog.textContent).toContain('Скасувати бронювання?');
    expect(dialog.textContent).toContain('Клієнт отримає сповіщення');
    expect(findButton(dialog, COMMON_TEXT.cancel)).toBeDefined();
    findButton(dialog, COMMON_TEXT.back)!.click();
    await waitUntilSettled();
    expect(http.match(request => request.method === 'POST')).toHaveLength(0);
    expect(readDialog()).toBeNull();
    expect(element.textContent).toContain('Підтверджено');
  });

  it('F-31 AC-4: a visitor is told nothing, so the question does not promise a notification @BKG-NTF-001', async () => {
    await open(
      buildDeskBooking({
        status: BookingStatus.Confirmed,
        actions: CONFIRMED,
        guest: {
          kind: GuestKind.Visitor,
          firstName: 'Іван',
          lastName: 'Петренко',
          phone: '+380501112233',
        },
      })
    );
    await askToCancel();
    expect(readDialog()!.textContent).not.toContain('отримає сповіщення');
  });

  it('F-31 AC-4: a confirmed cancellation sends it, and the card shows the cancelled state without actions @BKG-LC-001', async () => {
    await open();
    await askToCancel();
    findButton(readDialog()!, COMMON_TEXT.cancel)!.click();
    const request = http.expectOne(`${BOOKING}/cancel`);
    expect(request.request.method).toBe('POST');
    request.flush(buildDeskBooking({ status: BookingStatus.Cancelled, actions: [] }));
    await waitUntilSettled();
    expect(element.querySelector('ht-reception-card')?.textContent).toContain('Скасовано');
    expect(findButton(element, COMMON_TEXT.edit)).toBeUndefined();
    expect(readDialog()).toBeNull();
    expect(toast.successes[0]?.summary).toBe('Бронювання скасовано');
  });

  it('F-31 AC-3: a 409 naming BKG-LC-002 says the booking can no longer be cancelled and reads the list again @BKG-LC-002', async () => {
    await open();
    await askToCancel();
    findButton(readDialog()!, COMMON_TEXT.cancel)!.click();
    http
      .expectOne(`${BOOKING}/cancel`)
      .flush(
        { type: 'about:blank', title: 'Conflict', status: 409, detail: 'late', rule: 'BKG-LC-002' },
        { status: 409, statusText: 'Conflict' }
      );
    await waitUntilSettled();
    expect(toast.errors[0]?.detail).toBe(ANSWER_TEXT.windowClosed);
    http
      .expectOne(isList)
      .flush(buildDeskPage([buildDeskBooking({ status: BookingStatus.Confirmed, actions: [] })]));
    await waitUntilSettled();
    expect(findButton(element, COMMON_TEXT.cancel)).toBeUndefined();
  });
});
