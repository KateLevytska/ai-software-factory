import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Role } from '@shared/api/generated/api-models';
import { AUTH_CONFIG } from '../auth.config';
import { AuthEndpoint } from '../auth-endpoint.enum';
import { AuthQueryParam } from '../auth-query-param.enum';
import { buildSession } from '../testing/build-session';
import { SessionService } from './session-service';

@Component({ template: '' })
class BlankPage {}

const MINUTE_MS = 60_000;
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('SessionService', () => {
  let session: SessionService;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'profile', component: BlankPage },
          { path: 'login', component: BlankPage },
        ]),
      ],
    });
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  it('F-02 AC-3: keeps the session in localStorage and takes it back on the next visit', () => {
    const started = buildSession();
    session.start(started);
    expect(JSON.parse(localStorage.getItem(AUTH_CONFIG.storageKey) ?? 'null')).toEqual(started);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const nextVisit = TestBed.inject(SessionService);
    expect(nextVisit.isSignedIn()).toBe(false);
    nextVisit.restore();
    expect(nextVisit.isSignedIn()).toBe(true);
    expect(nextVisit.accessToken()).toBe('access-1');
  });

  it('F-02 AC-3: ignores a kept value that is not a session', () => {
    localStorage.setItem(AUTH_CONFIG.storageKey, '{"accessToken":1}');
    session.restore();
    expect(session.isSignedIn()).toBe(false);
  });

  it('F-02 AC-3: refreshes the access token the configured margin before it expires', () => {
    vi.useFakeTimers();
    const expiresInMs = 10 * MINUTE_MS;
    session.start(buildSession({ expiresAt: new Date(Date.now() + expiresInMs).toISOString() }));

    vi.advanceTimersByTime(expiresInMs - AUTH_CONFIG.refreshBeforeExpiryMs - 1);
    http.expectNone(AuthEndpoint.Refresh);
    vi.advanceTimersByTime(1);

    const request = http.expectOne(AuthEndpoint.Refresh);
    expect(request.request.body).toEqual({ refreshToken: 'refresh-1' });
    request.flush(buildSession({ accessToken: 'access-2', refreshToken: 'refresh-2' }));
    expect(session.accessToken()).toBe('access-2');
    expect(JSON.parse(localStorage.getItem(AUTH_CONFIG.storageKey) ?? '{}')).toEqual(
      expect.objectContaining({ refreshToken: 'refresh-2' })
    );
  });

  it('F-02 AC-3: refreshes at once a session whose margin has already begun', () => {
    vi.useFakeTimers();
    session.start(buildSession({ expiresAt: new Date(Date.now() + MINUTE_MS).toISOString() }));
    vi.advanceTimersByTime(0);
    http.expectOne(AuthEndpoint.Refresh).flush(buildSession({ accessToken: 'access-2' }));
    expect(session.accessToken()).toBe('access-2');
  });

  it('F-02 AC-4: shares one refresh request between concurrent callers', () => {
    session.start(buildSession());
    const tokens: string[] = [];
    session.refreshAccessToken().subscribe(token => tokens.push(token));
    session.refreshAccessToken().subscribe(token => tokens.push(token));

    http.expectOne(AuthEndpoint.Refresh).flush(buildSession({ accessToken: 'access-2' }));

    expect(tokens).toEqual(['access-2', 'access-2']);
  });

  it('F-02 AC-3: removes the session and opens sign-in with the return path when the refresh fails', async () => {
    await router.navigateByUrl('/profile');
    session.start(buildSession());
    session.refreshAccessToken().subscribe({ error: () => undefined });

    http.expectOne(AuthEndpoint.Refresh).flush(null, unauthorized);
    await vi.waitFor(() => expect(router.url).toContain('/login'));

    expect(session.isSignedIn()).toBe(false);
    expect(localStorage.getItem(AUTH_CONFIG.storageKey)).toBeNull();
    expect(router.parseUrl(router.url).queryParams[AuthQueryParam.ReturnUrl]).toBe('/profile');
  });

  it('F-02 AC-3: ends nothing twice when the session is already gone', () => {
    const navigate = vi.spyOn(router, 'navigate');
    session.removeExpiredSession();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('F-02 AC-3: signs out at the API and removes the session even when the API refuses', () => {
    session.start(buildSession());
    session.signOut().subscribe({ error: () => undefined });

    http.expectOne(AuthEndpoint.SignOut).flush(null, { status: 500, statusText: 'Server Error' });

    expect(session.isSignedIn()).toBe(false);
    expect(localStorage.getItem(AUTH_CONFIG.storageKey)).toBeNull();
  });

  it('F-02 AC-2: knows the role of the signed-in user @BKG-AUTH-001', () => {
    session.start(buildSession({}, Role.Receptionist));
    expect(session.hasRole(Role.Receptionist)).toBe(true);
    expect(session.hasRole(Role.Admin)).toBe(false);
    expect(session.hasAnyRole([Role.Admin, Role.Receptionist])).toBe(true);
    expect(session.user()?.firstName).toBe('Олена');
  });
});
