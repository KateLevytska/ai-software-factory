import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PasswordResetsService } from './password-resets-service';

describe('PasswordResetsService', () => {
  let service: PasswordResetsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PasswordResetsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-17 AC-1: asks for a code with POST /auth/password-resets and the e-mail only', () => {
    let done = false;
    service.sendCode('olena@mail.com').subscribe(() => (done = true));

    const request = http.expectOne('/auth/password-resets');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'olena@mail.com' });
    request.flush(null);
    expect(done).toBe(true);
  });

  it('F-17 AC-1: sets the password with POST /auth/password-resets/confirm, the e-mail, the code and the password', () => {
    service.reset('olena@mail.com', '123456', 'Hotel#2026').subscribe();

    const request = http.expectOne('/auth/password-resets/confirm');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'olena@mail.com',
      code: '123456',
      password: 'Hotel#2026',
    });
    request.flush(null);
  });
});
