import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import type { EmailRequest, PasswordReset } from '@shared/api/generated/api-models';

/**
 * The two requests of a password reset (UC-6): ask for a code, set the new password with it. It only
 * returns what the API answers; the page runs the requests (FE-DATA-05).
 */
@Service()
export class PasswordResetsService {
  private readonly http = inject(HttpClient);

  /** Asks for a code (`POST /auth/password-resets`); a repeated request replaces the code, and the answer is the same whether the account exists or not. */
  sendCode(email: string): Observable<void> {
    const body: EmailRequest = { email };
    return this.http.post<void>(AuthEndpoint.PasswordResets, body);
  }

  /** Sets the new password with the code (`POST /auth/password-resets/confirm`); the confirmation is checked here only, never sent. */
  reset(email: string, code: string, password: string): Observable<void> {
    const body: PasswordReset = { email, code, password };
    return this.http.post<void>(AuthEndpoint.PasswordResetConfirm, body);
  }
}
