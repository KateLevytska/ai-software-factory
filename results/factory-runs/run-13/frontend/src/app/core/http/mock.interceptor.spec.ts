import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { mockInterceptor } from './mock.interceptor';

describe('mockInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('F-02 AC-3: answers an operation of the contract from its mock', () => {
    let session: { user: { role: string } } | undefined;
    http
      .post<{ user: { role: string } }>(`${environment.apiBaseUrl}/auth/sign-in`, {
        email: 'admin@example.com',
        password: 'Hotel#2026',
      })
      .subscribe(body => (session = body));
    backend.expectNone(`${environment.apiBaseUrl}/auth/sign-in`);
    expect(session?.user.role).toBe('ADMIN');
  });

  it('F-02 AC-3: answers an error of the contract as a failed request', () => {
    let status = 0;
    http
      .post(`${environment.apiBaseUrl}/auth/sign-in`, { email: 'wrong@example.com', password: 'x' })
      .subscribe({ error: (error: { status: number }) => (status = error.status) });
    expect(status).toBe(401);
  });

  it('F-14 AC-3: gives the headers of a mocked error answer to the failed request', () => {
    let attemptsLeft: string | null = null;
    http
      .post(`${environment.apiBaseUrl}/auth/sign-in`, { email: 'wrong@example.com', password: 'x' })
      .subscribe({
        error: (error: HttpErrorResponse) =>
          (attemptsLeft = error.headers.get('X-Sign-In-Attempts-Left')),
      });
    expect(attemptsLeft).toBe('2');
  });

  it('F-02 AC-3: lets a request without a mock go on', () => {
    http.get(`${environment.apiBaseUrl}/hotels`).subscribe();
    backend.expectOne(`${environment.apiBaseUrl}/hotels`).flush([]);
  });
});
