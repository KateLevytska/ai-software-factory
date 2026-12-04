import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { Role } from '@shared/api/generated/api-models';
import { authGuard, guestGuard, roleGuard } from './role.guard';
import { SessionService } from './session-service/session-service';
import { buildSession } from './testing/build-session';
import { UserRole } from './user-role.enum';

const route = {} as ActivatedRouteSnapshot;
const buildState = (url: string) => ({ url }) as RouterStateSnapshot;

describe('role guards', () => {
  let session: SessionService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
  });

  const signInAs = (role: Role) => session.start(buildSession({}, role));
  const readUrl = (result: unknown) => router.serializeUrl(result as UrlTree);
  const run = (guard: typeof authGuard, url = '/') =>
    TestBed.runInInjectionContext(() => guard(route, buildState(url)));

  it('F-02 AC-1: sends a signed-out visitor to sign-in with the page they wanted @BKG-AUTH-001', () => {
    const wanted = '/admin/hotels?page=2';
    expect(readUrl(run(roleGuard(UserRole.Admin), wanted))).toBe(
      '/login?returnUrl=%2Fadmin%2Fhotels%3Fpage%3D2'
    );
    expect(readUrl(run(authGuard, '/profile'))).toBe('/login?returnUrl=%2Fprofile');
  });

  it('F-02 AC-2: sends a user of another role to their own area @BKG-AUTH-001', () => {
    signInAs(Role.Customer);
    expect(readUrl(run(roleGuard(UserRole.Receptionist), '/reception'))).toBe('/profile');
    signInAs(Role.Receptionist);
    expect(readUrl(run(roleGuard(UserRole.Admin), '/admin/hotels'))).toBe('/reception');
    signInAs(Role.Admin);
    expect(readUrl(run(roleGuard(UserRole.Customer), '/profile'))).toBe('/admin/hotels');
  });

  it('F-02 AC-2: lets a user with the role through @BKG-AUTH-001', () => {
    signInAs(Role.Receptionist);
    expect(run(roleGuard(UserRole.Receptionist, UserRole.Admin), '/reception')).toBe(true);
    expect(run(authGuard, '/profile')).toBe(true);
  });

  it('F-02 AC-2: sends a signed-in user from the sign-in and registration pages to their own area', () => {
    expect(run(guestGuard, '/login')).toBe(true);
    signInAs(Role.Admin);
    expect(readUrl(run(guestGuard, '/login'))).toBe('/admin/hotels');
    signInAs(Role.Customer);
    expect(readUrl(run(guestGuard, '/register'))).toBe('/profile');
  });
});
