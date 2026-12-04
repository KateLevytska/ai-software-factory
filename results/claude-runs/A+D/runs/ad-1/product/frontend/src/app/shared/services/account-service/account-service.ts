import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import {
  InvitationInput,
  Me,
  PasswordResetInput,
  RegisterInput,
  Session,
  SignInInput,
} from '@shared/api/generated/api-models';

/**
 * The account operations of the sign-in pages and the profile (DEF-ACC-*): one sign-in for every
 * role — only an e-mail and a password are sent, the role comes back with the session.
 */
@Service()
export class AccountService {
  private readonly http = inject(HttpClient);

  signIn(credentials: SignInInput): Observable<Session> {
    return this.http.post<Session>(AuthEndpoint.Login, credentials);
  }

  register(input: RegisterInput): Observable<Session> {
    return this.http.post<Session>(AuthEndpoint.Register, input);
  }

  sendResetCode(email: string): Observable<void> {
    return this.http.post<void>(AuthEndpoint.PasswordReset, { email });
  }

  resetPassword(input: PasswordResetInput): Observable<void> {
    return this.http.post<void>(AuthEndpoint.PasswordResetConfirm, input);
  }

  acceptInvitation(input: InvitationInput): Observable<Session> {
    return this.http.post<Session>(AuthEndpoint.InvitationAccept, input);
  }

  sendInvitationAgain(email: string): Observable<void> {
    return this.http.post<void>(AuthEndpoint.InvitationResend, { email });
  }

  sendEmailConfirmation(): Observable<void> {
    return this.http.post<void>(AuthEndpoint.EmailConfirmation, null);
  }

  confirmEmail(code: string): Observable<Me> {
    return this.http.post<Me>(AuthEndpoint.EmailConfirmationConfirm, { code });
  }
}
