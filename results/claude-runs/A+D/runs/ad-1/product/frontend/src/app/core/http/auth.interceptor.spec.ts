import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '@env/environment';
import { SessionService } from '@core/auth/session-service/session-service';
import { authInterceptor } from './auth.interceptor';
import { Role } from '@shared/api/generated/api-models';
import { buildSession } from '../../testing/form-fixtures';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    TestBed.inject(SessionService).start({
      ...buildSession(Role.Customer),
      accessToken: 'token-1',
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('adds the bearer token to API requests', () => {
    http.get(`${environment.apiBaseUrl}/items`).subscribe();
    const req = backend.expectOne(`${environment.apiBaseUrl}/items`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-1');
    req.flush([]);
  });

  it('never sends the token to other hosts', () => {
    http.get('https://cdn.example.org/a.json').subscribe();
    const req = backend.expectOne('https://cdn.example.org/a.json');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });
});
