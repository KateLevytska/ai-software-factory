import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { buildSession } from '@core/auth/testing/build-session';
import { errorInterceptor } from '@core/http/error.interceptor';
import type { Session } from '@shared/api/generated/api-models';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { CodeStepState } from './code-step-state';

const EMAIL = 'olena@mail.com';

/** A page that has the code step: the state is made in it, as every page makes its `RequestState`. */
@Component({ template: '' })
class Page {
  readonly state = new CodeStepState();
}

/** A page whose new code is not the registration's: it gives its own request. */
@Component({ template: '' })
class CustomPage {
  readonly state = new CodeStepState(() => of(undefined));
}

describe('CodeStepState', () => {
  let state: CodeStepState;
  let http: HttpTestingController;
  let sessions: Session[];

  const confirm = (code = '123456') =>
    state.confirm(EMAIL, code, session => sessions.push(session));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    state = TestBed.createComponent(Page).componentInstance.state;
    http = TestBed.inject(HttpTestingController);
    sessions = [];
  });

  afterEach(() => http.verify());

  it('F-16 AC-1: hands the session the check answers to the page', () => {
    confirm();
    expect(state.confirmation.busy()).toBe(true);
    http.expectOne('/auth/registrations/confirm').flush(buildSession());
    expect(sessions).toHaveLength(1);
    expect(state.confirmation.busy()).toBe(false);
    expect(state.notice()).toBeNull();
  });

  it('F-16 AC-4: a code the API refuses (422 at `code`) is refused at the code, without an alert', () => {
    confirm('000000');
    http
      .expectOne('/auth/registrations/confirm')
      .flush(
        { title: 'Unprocessable', status: 422, errors: [{ field: 'code', message: 'wrong' }] },
        { status: 422, statusText: 'Unprocessable' }
      );
    expect(state.refused()).toBe(true);
    expect(state.notice()).toBeNull();
    expect(sessions).toEqual([]);
  });

  it('F-16 AC-4: any other failure of the check says so in an alert, not at the code', () => {
    confirm();
    http
      .expectOne('/auth/registrations/confirm')
      .flush(null, { status: 500, statusText: 'Server Error' });
    expect(state.refused()).toBe(false);
    expect(state.notice()).toEqual({
      variant: AlertVariant.Default,
      title: CODE_STEP_TEXT.confirmFailedTitle,
      text: CODE_STEP_TEXT.failed,
    });
  });

  it('F-16 AC-4: a new code is asked for and the notice names the e-mail, the earlier code no longer working', () => {
    state.sendNewCode(EMAIL);
    expect(state.resending.busy()).toBe(true);
    expect(state.notice()).toBeNull();
    const request = http.expectOne('/auth/registrations/code');
    expect(request.request.body).toEqual({ email: EMAIL });
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(state.notice()).toEqual({
      variant: AlertVariant.Info,
      title: CODE_STEP_TEXT.resentTitle,
      text: CODE_STEP_TEXT.resent(EMAIL),
    });
  });

  it('F-18 AC-2: runs the check a page gives (more than the code) and a new code of the request it gives, and keeps a failed check out of the new-code notice', () => {
    const custom = TestBed.createComponent(CustomPage).componentInstance.state;
    custom.check(of(buildSession()), session => sessions.push(session));
    expect(sessions).toHaveLength(1);
    custom.sendNewCode(EMAIL);
    expect(custom.resendNotice()?.title).toBe(CODE_STEP_TEXT.resentTitle);
    custom.check(
      throwError(() => new Error('failed')),
      () => undefined
    );
    expect(custom.notice()?.title).toBe(CODE_STEP_TEXT.confirmFailedTitle);
    expect(custom.resendNotice()).toBeNull();
    http.expectNone('/auth/registrations/code');
  });

  it('F-16 AC-4: a failed new code says so, and a later check replaces that notice', () => {
    state.sendNewCode(EMAIL);
    http.expectOne('/auth/registrations/code').flush(null, { status: 500, statusText: 'Error' });
    expect(state.notice()?.title).toBe(CODE_STEP_TEXT.resendFailedTitle);
    confirm();
    expect(state.notice()).toBeNull();
    http.expectOne('/auth/registrations/confirm').flush(buildSession());
  });
});
