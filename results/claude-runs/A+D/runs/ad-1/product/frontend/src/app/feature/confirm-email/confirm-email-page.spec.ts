import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import { Role } from '@shared/api/generated/api-models';
import { buildSession, submitForm, typeInto } from '../../testing/form-fixtures';
import { ConfirmEmailPage } from './confirm-email-page';
import { CONFIRM_EMAIL_TEXT } from './models/confirm-email.constants';

describe('ConfirmEmailPage', () => {
  let fixture: ComponentFixture<ConfirmEmailPage>;
  let http: HttpTestingController;
  let session: SessionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmEmailPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
      ],
    }).compileComponents();
    session = TestBed.inject(SessionService);
    session.start(buildSession(Role.Customer));
    fixture = TestBed.createComponent(ConfirmEmailPage);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('F-02 AC-5: names the address and confirms it with the code @DEF-ACC-07', async () => {
    const landing = vi.spyOn(session, 'navigateToLanding').mockReturnValue(undefined);
    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('olena@mail.com');
    typeInto(element, CONFIRM_EMAIL_TEXT.code, '123456');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    const request = http.expectOne(req => req.url.endsWith(AuthEndpoint.EmailConfirmationConfirm));
    expect(request.request.body).toEqual({ code: '123456' });
    request.flush({ ...buildSession(Role.Customer).user, emailConfirmed: true });
    await fixture.whenStable();
    expect(session.user()?.emailConfirmed).toBe(true);
    expect(landing).toHaveBeenCalled();
  });

  it('F-02 AC-5: a new code can be asked for', async () => {
    const element: HTMLElement = fixture.nativeElement;
    const resend = [...element.querySelectorAll('button')].find(button =>
      button.textContent?.includes(CONFIRM_EMAIL_TEXT.resend)
    );
    resend?.click();
    http.expectOne(req => req.url.endsWith(AuthEndpoint.EmailConfirmation)).flush(null);
    await fixture.whenStable();
    expect(element.textContent).toContain(CONFIRM_EMAIL_TEXT.sent('olena@mail.com'));
  });
});
