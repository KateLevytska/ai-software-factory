import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RegisterService } from './register-service';

describe('RegisterService', () => {
  let service: RegisterService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RegisterService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-16 AC-1: registers with POST /auth/registrations holding the four fields, trimmed names, no role and no confirmation', () => {
    const emails: string[] = [];
    service
      .register({
        firstName: ' Олена ',
        lastName: 'Іваненко ',
        email: 'olena@mail.com',
        password: 'Hotel#2026',
        confirmPassword: 'Hotel#2026',
      })
      .subscribe(result => emails.push(result.email));

    const request = http.expectOne('/auth/registrations');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      firstName: 'Олена',
      lastName: 'Іваненко',
      email: 'olena@mail.com',
      password: 'Hotel#2026',
    });
    request.flush({ email: 'olena@mail.com' });
    expect(emails).toEqual(['olena@mail.com']);
  });
});
