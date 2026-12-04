import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { AccountService } from './account-service';

describe('AccountService', () => {
  let service: AccountService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AccountService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-02 AC-1: signs in with the e-mail and the password only, never a role', () => {
    service.signIn({ email: 'olena@mail.com', password: 'Hotel#2026' }).subscribe();
    const request = http.expectOne(AuthEndpoint.Login);
    expect(request.request.body).toEqual({ email: 'olena@mail.com', password: 'Hotel#2026' });
    request.flush({});
  });

  it('sends each account operation to its endpoint', () => {
    const secret = { password: 'x', confirmPassword: 'x' };
    service.register({ firstName: 'О', lastName: 'К', email: 'a@b.ua', ...secret }).subscribe();
    service.sendResetCode('a@b.ua').subscribe();
    service.resetPassword({ email: 'a@b.ua', code: '123456', ...secret }).subscribe();
    service
      .acceptInvitation({
        email: 'a@b.ua',
        code: '123456',
        firstName: 'О',
        lastName: 'К',
        ...secret,
      })
      .subscribe();
    service.sendInvitationAgain('a@b.ua').subscribe();
    service.sendEmailConfirmation().subscribe();
    service.confirmEmail('123456').subscribe();
    for (const endpoint of [
      AuthEndpoint.Register,
      AuthEndpoint.PasswordReset,
      AuthEndpoint.PasswordResetConfirm,
      AuthEndpoint.InvitationAccept,
      AuthEndpoint.InvitationResend,
      AuthEndpoint.EmailConfirmation,
      AuthEndpoint.EmailConfirmationConfirm,
    ])
      http.expectOne(endpoint).flush({});
  });
});
