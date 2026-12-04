import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MessageService } from 'primeng/api';
import { errorInterceptor } from '@core/http/error.interceptor';
import { Role, type Profile } from '@shared/api/generated/api-models';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { EmailChangeStep } from '../../models/email-change-step.enum';
import { PROFILE_TEXT } from '../../models/profile.constants';
import { EmailChangeState } from './email-change-state';

const PROFILE: Profile = {
  id: 'u-1',
  role: Role.Customer,
  firstName: 'Олена',
  lastName: 'Іваненко',
  email: 'olena@mail.com',
  emailConfirmed: true,
  phone: null,
};
const NEW_EMAIL = 'olena.new@mail.com';

describe('EmailChangeState', () => {
  let state: EmailChangeState;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        MessageService,
      ],
    });
    http = TestBed.inject(HttpTestingController);
    state = TestBed.runInInjectionContext(() => new EmailChangeState());
  });

  /** Sends the code to the new e-mail, so the state is at its code step. */
  const enterCodeStep = () => {
    state.open();
    state.sendCode({ email: NEW_EMAIL });
    http.expectOne('/me/email-change').flush(null, { status: 204, statusText: 'No Content' });
  };

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('F-24 AC-3: opens at the e-mail step and closing forgets the attempt', () => {
    state.open();
    expect(state.step()).toBe(EmailChangeStep.Email);
    state.sendCode({ email: NEW_EMAIL });
    http.expectOne('/me/email-change').flush(null, { status: 204, statusText: 'No Content' });
    expect(state.step()).toBe(EmailChangeStep.Code);
    expect(state.newEmail()).toBe(NEW_EMAIL);

    state.close();
    expect(state.step()).toBe(EmailChangeStep.Closed);
    expect(state.newEmail()).toBe('');
  });

  it('F-24 AC-2: stays at the e-mail step and names the e-mail that has an account @BKG-AUTH-002', () => {
    state.open();
    state.sendCode({ email: NEW_EMAIL });
    http
      .expectOne('/me/email-change')
      .flush(
        { title: 'Conflict', status: 409, detail: 'x', errors: [{ field: 'email', message: 'x' }] },
        { status: 409, statusText: 'Conflict' }
      );
    expect(state.step()).toBe(EmailChangeStep.Email);
    expect(state.emailRefusal()?.sentValue).toBe(NEW_EMAIL);
    expect(state.request().message()).toBeNull();
  });

  it('F-24 AC-1: confirms with the code, closes, says so and hands over the profile with the new e-mail', () => {
    const toast = vi.spyOn(TestBed.inject(ToastService), 'showSuccess');
    const changed: string[] = [];
    enterCodeStep();
    state.confirm('123456', profile => changed.push(profile.email));
    http.expectOne('/me/email-change/confirm').flush({ ...PROFILE, email: NEW_EMAIL });

    expect(changed).toEqual([NEW_EMAIL]);
    expect(state.step()).toBe(EmailChangeStep.Closed);
    expect(toast).toHaveBeenCalledWith(PROFILE_TEXT.emailChanged, {
      detail: PROFILE_TEXT.emailChangedDetail(NEW_EMAIL),
    });
  });

  it('F-24 AC-3: asks for a new code for the e-mail entered', () => {
    enterCodeStep();
    state.sendNewCode();
    const request = http.expectOne('/me/email-change');
    expect(request.request.body).toEqual({ email: NEW_EMAIL });
    request.flush(null, { status: 204, statusText: 'No Content' });
  });
});
