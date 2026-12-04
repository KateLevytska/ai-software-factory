import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '@env/environment';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let session: SessionService;

  beforeEach(() => {
    clearStoredSession();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('F-02 AC-4: adds the bearer token to API requests', () => {
    session.start(buildSession({ accessToken: 'token-1' }));
    http.get(`${environment.apiBaseUrl}/items`).subscribe();
    const req = backend.expectOne(`${environment.apiBaseUrl}/items`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-1');
    req.flush([]);
  });

  it('F-02 AC-4: never sends the token to other hosts', () => {
    session.start(buildSession({ accessToken: 'token-1' }));
    http.get('https://cdn.example.org/a.json').subscribe();
    const req = backend.expectOne('https://cdn.example.org/a.json');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('F-02 AC-4: sends no token when nobody is signed in', () => {
    http.get(`${environment.apiBaseUrl}/hotels`).subscribe();
    const req = backend.expectOne(`${environment.apiBaseUrl}/hotels`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([]);
  });
});
