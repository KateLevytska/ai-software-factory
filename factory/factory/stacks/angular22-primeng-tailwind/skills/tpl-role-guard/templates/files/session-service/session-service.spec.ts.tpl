import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { SessionService } from './session-service';
import { AuthEndpoint } from '../auth-endpoint.enum';
import { UserRole } from '../user-role.enum';

const [ROLE_A, ROLE_B] = Object.values(UserRole);

describe('SessionService', () => {
  let session: SessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
    session.start({
      accessToken: 'old',
      refreshToken: 'r-1',
      user: { id: 'u-1', displayName: 'User', roles: [ROLE_A] },
    });
  });

  afterEach(() => http.verify());

  it('checks roles of the signed-in user', () => {
    expect(session.isSignedIn()).toBe(true);
    expect(session.hasRole(ROLE_A)).toBe(true);
    expect(session.hasRole(ROLE_B)).toBe(false);
    expect(session.hasAnyRole([ROLE_B, ROLE_A])).toBe(true);
  });

  it('shares one refresh request between concurrent callers', () => {
    const tokens: string[] = [];
    session.refreshAccessToken().subscribe(token => tokens.push(token));
    session.refreshAccessToken().subscribe(token => tokens.push(token));

    const req = http.expectOne(AuthEndpoint.Refresh);
    expect(req.request.body).toEqual({ refreshToken: 'r-1' });
    req.flush({ accessToken: 'new' });

    expect(tokens).toEqual(['new', 'new']);
    expect(session.accessToken()).toBe('new');
  });

  it('signs out when the refresh fails', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    session.refreshAccessToken().subscribe({ error: () => undefined });

    http
      .expectOne(AuthEndpoint.Refresh)
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(session.isSignedIn()).toBe(false);
    expect(navigate).toHaveBeenCalled();
  });
});
