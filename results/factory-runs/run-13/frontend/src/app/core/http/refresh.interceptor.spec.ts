import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '@env/environment';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { apiBaseUrlInterceptor } from './api-base-url.interceptor';
import { authInterceptor } from './auth.interceptor';
import { refreshInterceptor } from './refresh.interceptor';

@Component({ template: '' })
class BlankPage {}

describe('refreshInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let session: SessionService;
  let router: Router;
  const buildApiUrl = (path: string) => `${environment.apiBaseUrl}${path}`;
  const unauthorized = { status: 401, statusText: 'Unauthorized' };

  beforeEach(() => {
    clearStoredSession();
    TestBed.configureTestingModule({
      providers: [
        // The session asks for AuthEndpoint.Refresh as a path; the base URL comes from its interceptor, as in the app.
        provideHttpClient(
          withInterceptors([apiBaseUrlInterceptor, authInterceptor, refreshInterceptor])
        ),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'profile', component: BlankPage },
          { path: 'login', component: BlankPage },
        ]),
      ],
    });
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
    session.start(buildSession({ accessToken: 'old' }));
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('F-02 AC-4: refreshes once for parallel 401s and retries each request with the new token', () => {
    const results: unknown[] = [];
    http.get(buildApiUrl('/a')).subscribe(result => results.push(result));
    http.get(buildApiUrl('/b')).subscribe(result => results.push(result));

    backend.expectOne(buildApiUrl('/a')).flush(null, unauthorized);
    backend.expectOne(buildApiUrl('/b')).flush(null, unauthorized);
    backend
      .expectOne(buildApiUrl(AuthEndpoint.Refresh))
      .flush(buildSession({ accessToken: 'new', refreshToken: 'refresh-2' }));

    const retryA = backend.expectOne(buildApiUrl('/a'));
    const retryB = backend.expectOne(buildApiUrl('/b'));
    expect(retryA.request.headers.get('Authorization')).toBe('Bearer new');
    retryA.flush('A');
    retryB.flush('B');
    expect(results).toEqual(['A', 'B']);
  });

  it('F-02 AC-4: retries with the current token, without a second refresh, when another request refreshed meanwhile', () => {
    const results: unknown[] = [];
    http.get(buildApiUrl('/a')).subscribe(result => results.push(result));
    http.get(buildApiUrl('/b')).subscribe(result => results.push(result));
    const first = backend.expectOne(buildApiUrl('/a'));
    const second = backend.expectOne(buildApiUrl('/b'));

    first.flush(null, unauthorized);
    backend
      .expectOne(buildApiUrl(AuthEndpoint.Refresh))
      .flush(buildSession({ accessToken: 'new' }));
    backend.expectOne(buildApiUrl('/a')).flush('A');
    // The second answer arrives after the refresh: its request carried the old token.
    second.flush(null, unauthorized);

    backend.expectNone(buildApiUrl(AuthEndpoint.Refresh));
    const retry = backend.expectOne(buildApiUrl('/b'));
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
    retry.flush('B');
    expect(results).toEqual(['A', 'B']);
  });

  it('F-02 AC-3: removes the session and opens sign-in with the return path when a request is refused after the refresh', async () => {
    await router.navigateByUrl('/profile');
    http.get(buildApiUrl('/a')).subscribe({ error: () => undefined });

    backend.expectOne(buildApiUrl('/a')).flush(null, unauthorized);
    backend
      .expectOne(buildApiUrl(AuthEndpoint.Refresh))
      .flush(buildSession({ accessToken: 'new' }));
    backend.expectOne(buildApiUrl('/a')).flush(null, unauthorized);
    await vi.waitFor(() => expect(router.url).toBe('/login?returnUrl=%2Fprofile'));

    expect(session.isSignedIn()).toBe(false);
  });

  it('F-02 AC-3: removes the session when the refresh itself fails', async () => {
    await router.navigateByUrl('/profile');
    http.get(buildApiUrl('/a')).subscribe({ error: () => undefined });

    backend.expectOne(buildApiUrl('/a')).flush(null, unauthorized);
    backend.expectOne(buildApiUrl(AuthEndpoint.Refresh)).flush(null, unauthorized);
    await vi.waitFor(() => expect(router.url).toBe('/login?returnUrl=%2Fprofile'));

    expect(session.isSignedIn()).toBe(false);
  });

  it('F-02 AC-4: refreshes for no 401 of another host', () => {
    let status = 0;
    http
      .get('https://cdn.example.org/a.json')
      .subscribe({ error: (error: { status: number }) => (status = error.status) });
    backend
      .expectOne('https://cdn.example.org/a.json')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expect(session.isSignedIn()).toBe(true);
  });

  it('F-02 AC-3: passes other errors through untouched', () => {
    let status = 0;
    http.get(buildApiUrl('/a')).subscribe({ error: error => (status = error.status) });
    backend.expectOne(buildApiUrl('/a')).flush(null, { status: 500, statusText: 'Server Error' });
    expect(status).toBe(500);
    expect(session.isSignedIn()).toBe(true);
  });
});
