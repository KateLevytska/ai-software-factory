import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { buildSession } from '@core/auth/testing/build-session';
import type { Session } from '@shared/api/generated/api-models';
import { CodeStepService } from './code-step-service';

const EMAIL = 'olena@mail.com';

describe('CodeStepService', () => {
  let service: CodeStepService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CodeStepService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-16 AC-1: confirms the e-mail with POST /auth/registrations/confirm holding the e-mail and the code only, and returns the session', () => {
    const sessions: Session[] = [];
    service.confirm(EMAIL, '123456').subscribe(session => sessions.push(session));
    const request = http.expectOne('/auth/registrations/confirm');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: EMAIL, code: '123456' });
    request.flush(buildSession());
    expect(sessions).toHaveLength(1);
  });

  it('F-16 AC-4: asks for a new code with POST /auth/registrations/code holding the e-mail only', () => {
    let done = false;
    service.sendNewCode(EMAIL).subscribe(() => (done = true));
    const request = http.expectOne('/auth/registrations/code');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: EMAIL });
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });
});
