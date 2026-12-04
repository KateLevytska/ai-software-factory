import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import type { Registration, RegistrationResult } from '@shared/api/generated/api-models';
import type { RegisterFormModel } from '../../models/register-form.model';

/** Registers a customer through the API (`POST /auth/registrations`, UC-4); the e-mail then waits for its code. */
@Service()
export class RegisterService {
  private readonly http = inject(HttpClient);

  /** Sends the names, the e-mail and the password — no confirmation, no role: the server makes a customer (AC-1). */
  register(model: RegisterFormModel): Observable<RegistrationResult> {
    const body: Registration = {
      firstName: model.firstName.trim(),
      lastName: model.lastName.trim(),
      email: model.email,
      password: model.password,
    };
    return this.http.post<RegistrationResult>(AuthEndpoint.Registrations, body);
  }
}
