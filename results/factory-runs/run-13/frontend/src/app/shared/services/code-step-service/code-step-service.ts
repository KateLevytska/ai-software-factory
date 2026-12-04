import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import type { EmailCode, EmailRequest, Session } from '@shared/api/generated/api-models';

/**
 * The two requests of the code step of a registration (UC-4): confirm the e-mail with its code, ask
 * for a new code. It only returns what the API answers; the page runs the requests and keeps the
 * session (FE-DATA-05).
 */
@Service()
export class CodeStepService {
  private readonly http = inject(HttpClient);

  /** Confirms the e-mail with the code (`POST /auth/registrations/confirm`); the API answers the session of the customer it signs in. */
  confirm(email: string, code: string): Observable<Session> {
    const body: EmailCode = { email, code };
    return this.http.post<Session>(AuthEndpoint.RegistrationConfirm, body);
  }

  /** Asks for a new code (`POST /auth/registrations/code`), which replaces the earlier one. */
  sendNewCode(email: string): Observable<void> {
    const body: EmailRequest = { email };
    return this.http.post<void>(AuthEndpoint.RegistrationCode, body);
  }
}
