import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import { Role } from '@shared/api/generated/api-models';
import { buildSession, submitForm, typeInto } from '../../testing/form-fixtures';
import { InvitationPage } from './invitation-page';
import { INVITATION_TEXT } from './models/invitation.constants';

describe('InvitationPage', () => {
  let fixture: ComponentFixture<InvitationPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InvitationPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(InvitationPage);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('F-02 AC-7: the invited member sets a password with the code and is signed in @BKG-STAFF-001', async () => {
    const session = TestBed.inject(SessionService);
    const landing = vi.spyOn(session, 'navigateToLanding').mockReturnValue(undefined);
    const element: HTMLElement = fixture.nativeElement;
    typeInto(element, INVITATION_TEXT.email, 'desk@hotel.ua');
    typeInto(element, INVITATION_TEXT.code, '654321');
    typeInto(element, INVITATION_TEXT.firstName, 'Ірина');
    typeInto(element, INVITATION_TEXT.lastName, 'Нова');
    typeInto(element, INVITATION_TEXT.password, 'Hotel#2026');
    typeInto(element, INVITATION_TEXT.confirmPassword, 'Hotel#2026');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    http
      .expectOne(req => req.url.endsWith(AuthEndpoint.InvitationAccept))
      .flush(buildSession(Role.Receptionist));
    await fixture.whenStable();
    expect(session.role()).toBe(Role.Receptionist);
    expect(landing).toHaveBeenCalled();
  });

  it('F-02 AC-7: a new code can be asked for once the e-mail is valid', async () => {
    const element: HTMLElement = fixture.nativeElement;
    typeInto(element, INVITATION_TEXT.email, 'desk@hotel.ua');
    await fixture.whenStable();
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.includes(INVITATION_TEXT.resend))
      ?.click();
    http.expectOne(req => req.url.endsWith(AuthEndpoint.InvitationResend)).flush(null);
    await fixture.whenStable();
    expect(element.textContent).toContain(INVITATION_TEXT.resent);
  });
});
