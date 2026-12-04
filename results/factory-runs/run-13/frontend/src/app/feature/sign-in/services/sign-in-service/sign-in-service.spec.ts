import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { buildSession } from '@core/auth/testing/build-session';
import type { Session } from '@shared/api/generated/api-models';
import { SignInService } from './sign-in-service';

describe('SignInService', () => {
  let service: SignInService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SignInService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-14 AC-1: posts the e-mail and the password to /auth/sign-in and nothing else, and answers the session @BKG-AUTH-001', () => {
    let session: Session | undefined;
    const credentials = { email: 'olena@mail.com', password: 'Hotel#2026', role: 'ADMIN' };
    service.signIn(credentials).subscribe(answer => (session = answer));

    const request = http.expectOne('/auth/sign-in');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'olena@mail.com', password: 'Hotel#2026' });
    const answer = buildSession();
    request.flush(answer);

    expect(session).toEqual(answer);
  });
});
