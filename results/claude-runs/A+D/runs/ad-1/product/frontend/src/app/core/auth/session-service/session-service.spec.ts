import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Role } from '@shared/api/generated/api-models';
import { buildSession } from '../../../testing/form-fixtures';
import { AuthEndpoint } from '../auth-endpoint.enum';
import { SessionService } from './session-service';

describe('SessionService', () => {
  let session: SessionService;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    session.start({ ...buildSession(Role.Customer), accessToken: 'old', refreshToken: 'r-1' });
  });

  afterEach(() => http.verify());

  it('F-02 AC-1: takes the role from the session the API answered @DEF-SEC-04', () => {
    expect(session.isSignedIn()).toBe(true);
    expect(session.hasRole(Role.Customer)).toBe(true);
    expect(session.hasRole(Role.Admin)).toBe(false);
    expect(session.hasAnyRole([Role.Admin, Role.Customer])).toBe(true);
  });

  it('keeps the session between visits @DEF-SEC-03', () => {
    const again = TestBed.runInInjectionContext(() => new SessionService());
    expect(again.accessToken()).toBe('old');
    session.updateUser({ ...buildSession(Role.Customer).user, firstName: 'Нова' });
    expect(session.user()?.firstName).toBe('Нова');
  });

  it('shares one refresh request between concurrent callers and keeps the new tokens', () => {
    const tokens: string[] = [];
    session.refreshAccessToken().subscribe(token => tokens.push(token));
    session.refreshAccessToken().subscribe(token => tokens.push(token));
    const req = http.expectOne(AuthEndpoint.Refresh);
    expect(req.request.body).toEqual({ refreshToken: 'r-1' });
    req.flush({ ...buildSession(Role.Customer), accessToken: 'new', refreshToken: 'r-2' });
    expect(tokens).toEqual(['new', 'new']);
    expect(session.accessToken()).toBe('new');
    expect(session.canRefresh()).toBe(true);
  });

  it('ends the session when the refresh fails', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    session.refreshAccessToken().subscribe({ error: () => undefined });
    http.expectOne(AuthEndpoint.Refresh).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(session.isSignedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('signs out on the server too', () => {
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    session.signOut();
    http.expectOne(AuthEndpoint.Logout).flush(null);
    expect(session.isSignedIn()).toBe(false);
  });

  it('lands each role in its area, or back where the visitor came from @DEF-SEC-04', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const byUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    session.navigateToLanding('/hotels/1?guests=2');
    expect(byUrl).toHaveBeenCalledWith('/hotels/1?guests=2');
    session.navigateToLanding('//evil.example');
    expect(navigate).toHaveBeenCalledWith(['/']);
    session.start(buildSession(Role.Admin));
    session.navigateToLanding();
    expect(navigate).toHaveBeenCalledWith(['/admin/hotels']);
  });
});
