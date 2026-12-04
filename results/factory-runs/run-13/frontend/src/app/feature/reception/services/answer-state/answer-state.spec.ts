import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus, DeskAction } from '@shared/api/generated/api-models';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { ANSWER_TEXT } from '../../models/answer.constants';
import type { DeskListViewModel } from '../../models/desk.model';
import { buildDeskBooking } from '../../testing/build-desk-booking';
import { toDeskCard } from '../../utils/to-desk-card.util';
import { AnswerState, type AnswerTarget } from './answer-state';

class FakeToast {
  readonly successes: string[] = [];
  readonly errors: string[] = [];
  showSuccess(summary: string): void {
    this.successes.push(summary);
  }
  showError(summary: string): void {
    this.errors.push(summary);
  }
}

const buildProblem = (status: number, errors?: unknown[]) => ({
  type: 'about:blank',
  title: 'Problem',
  status,
  detail: 'English detail',
  ...(errors ? { errors } : {}),
});

describe('AnswerState', () => {
  let http: HttpTestingController;
  let toast: FakeToast;
  let shown: DeskListViewModel | undefined;
  let reloads: number;
  let state: AnswerState;

  const target: AnswerTarget = {
    list: () => shown,
    replace: list => (shown = list),
    reload: () => reloads++,
  };

  beforeEach(() => {
    toast = new FakeToast();
    reloads = 0;
    shown = { items: [toDeskCard(buildDeskBooking(), 'uk-UA')], total: 1, pageCount: 1 };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        { provide: ToastService, useValue: toast },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    state = TestBed.runInInjectionContext(() => new AnswerState(target));
  });

  afterEach(() => http.verify());

  it('F-30 AC-1: a change opens no question; an answer and a cancellation open one about their booking @BKG-DESK-001', () => {
    state.ask({ bookingId: 'b-1', action: DeskAction.Change });
    expect(state.asking()).toBeNull();

    state.ask({ bookingId: 'b-1', action: DeskAction.Cancel });
    expect(state.asking()?.action).toBe(DeskAction.Cancel);

    state.ask({ bookingId: 'b-1', action: DeskAction.Reject });
    expect(state.asking()?.action).toBe(DeskAction.Reject);
    expect(state.asking()?.card.id).toBe('b-1');
  });

  it('F-30 AC-2: closing the question sends nothing', () => {
    state.ask({ bookingId: 'b-1', action: DeskAction.Confirm });
    state.close();
    expect(state.asking()).toBeNull();
  });

  it('F-30 AC-2: a done answer replaces the card, closes the question and says so @BKG-LC-001', () => {
    state.ask({ bookingId: 'b-1', action: DeskAction.Confirm });
    state.send(null);
    expect(state.busy()).toBe(true);
    http
      .expectOne('/desk/bookings/b-1/confirm')
      .flush(buildDeskBooking({ status: BookingStatus.Confirmed, actions: [] }));

    expect(shown?.items[0]?.stateText).toBe('Підтверджено');
    expect(state.question()).toBeNull();
    expect(toast.successes).toHaveLength(1);
  });

  it('F-30 AC-3: the reason the server refused is kept to show at its field, and the question stays @BKG-LC-001', async () => {
    state.ask({ bookingId: 'b-1', action: DeskAction.Reject });
    state.send('Причина');
    http
      .expectOne('/desk/bookings/b-1/reject')
      .flush(buildProblem(422, [{ field: 'reason', message: 'x' }]), {
        status: 422,
        statusText: 'Unprocessable Entity',
      });
    TestBed.tick();

    expect(state.refusedReason()).toBe('Причина');
    expect(state.question()).not.toBeNull();
    expect(toast.errors).toEqual([]);
  });

  it('F-30 AC-4: a 409 closes the question, says the booking changed and reads the list again @BKG-LC-001', () => {
    state.ask({ bookingId: 'b-1', action: DeskAction.Confirm });
    state.send(null);
    http
      .expectOne('/desk/bookings/b-1/confirm')
      .flush(buildProblem(409), { status: 409, statusText: 'Conflict' });
    TestBed.tick();

    expect(toast.errors).toEqual([ANSWER_TEXT.changedTitle]);
    expect(state.question()).toBeNull();
    expect(reloads).toBe(1);
  });

  it('F-30 AC-2: another failure is a toast with no reload; a booking that is not theirs or gone (404) reads the list again @BKG-AUTH-001', () => {
    state.ask({ bookingId: 'b-1', action: DeskAction.Confirm });
    state.send(null);
    http
      .expectOne('/desk/bookings/b-1/confirm')
      .flush(buildProblem(500), { status: 500, statusText: 'Server Error' });
    TestBed.tick();
    expect(toast.errors).toEqual([ANSWER_TEXT.failedTitle]);
    expect(reloads).toBe(0);

    state.ask({ bookingId: 'b-1', action: DeskAction.Confirm });
    state.send(null);
    http
      .expectOne('/desk/bookings/b-1/confirm')
      .flush(buildProblem(404), { status: 404, statusText: 'Not Found' });
    TestBed.tick();
    expect(reloads).toBe(1);
  });
});
