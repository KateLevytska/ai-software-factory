import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { buildSession } from '@core/auth/testing/build-session';
import type { Session } from '@shared/api/generated/api-models';
import { InvitationService } from './invitation-service';

describe('InvitationService', () => {
  let service: InvitationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(InvitationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-18 AC-1 @BKG-STAFF-001: accepts with POST /auth/invitations/accept, trimmed names and no confirmation, and returns the session', () => {
    const sessions: Session[] = [];
    service
      .accept({
        email: 'reception@mail.com',
        code: '123456',
        firstName: ' Андрій ',
        lastName: 'Мельник ',
        password: 'Hotel#2026',
        confirmPassword: 'Hotel#2026',
      })
      .subscribe(session => sessions.push(session));

    const request = http.expectOne('/auth/invitations/accept');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'reception@mail.com',
      code: '123456',
      firstName: 'Андрій',
      lastName: 'Мельник',
      password: 'Hotel#2026',
    });
    request.flush(buildSession());
    expect(sessions).toHaveLength(1);
  });

  it('F-18 AC-2: asks for a new code with POST /auth/invitations/code and the e-mail', () => {
    let done = false;
    service.sendNewCode('reception@mail.com').subscribe(() => (done = true));
    const request = http.expectOne('/auth/invitations/code');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'reception@mail.com' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });
});
