import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import type { EmailRequest, InvitationAcceptance, Session } from '@shared/api/generated/api-models';
import type { InvitationFormModel } from '../../models/invitation-form.model';

/** The two requests of an invitation (UC-21): accept it with the code, ask for a new code. The page runs them and keeps the session (FE-DATA-05). */
@Service()
export class InvitationService {
  private readonly http = inject(HttpClient);

  /** Sends the e-mail, the code, the names and the password — no confirmation: the API answers the session of the account that is now ACTIVE (`POST /auth/invitations/accept`). */
  accept(model: InvitationFormModel): Observable<Session> {
    const body: InvitationAcceptance = {
      email: model.email,
      code: model.code,
      firstName: model.firstName.trim(),
      lastName: model.lastName.trim(),
      password: model.password,
    };
    return this.http.post<Session>(AuthEndpoint.InvitationAccept, body);
  }

  /** Asks for a new code of an invited account (`POST /auth/invitations/code`), which replaces the earlier one. */
  sendNewCode(email: string): Observable<void> {
    const body: EmailRequest = { email };
    return this.http.post<void>(AuthEndpoint.InvitationCode, body);
  }
}
