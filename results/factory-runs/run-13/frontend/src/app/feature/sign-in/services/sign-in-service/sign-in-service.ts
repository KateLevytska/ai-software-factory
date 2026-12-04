import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import type { Credentials, Session } from '@shared/api/generated/api-models';

/** Signs an account of any role in through the API (`POST /auth/sign-in`, UC-5); the page keeps the session it answers. */
@Service()
export class SignInService {
  private readonly http = inject(HttpClient);

  /** Sends the e-mail and the password, and nothing else: the server decides the role (FE-AUTH-04). */
  signIn(credentials: Credentials): Observable<Session> {
    return this.http.post<Session>(AuthEndpoint.SignIn, {
      email: credentials.email,
      password: credentials.password,
    });
  }
}
