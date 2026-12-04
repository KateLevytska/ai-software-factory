import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';
import { authGuard, guestGuard, roleGuard } from './role.guard';
import { SessionService } from './session-service/session-service';
import { UserRole } from './user-role.enum';

const [ROLE_A, ROLE_B] = Object.values(UserRole);
const route = {} as ActivatedRouteSnapshot;
const state = {} as RouterStateSnapshot;

describe('role guards', () => {
  let session: SessionService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
  });

  const signIn = (roles: UserRole[]) =>
    session.start({ accessToken: 'a', refreshToken: 'r', user: { id: 'u', displayName: 'U', roles } });
  const readUrl = (result: unknown) => router.serializeUrl(result as UrlTree);
  const run = (guard: typeof authGuard) => TestBed.runInInjectionContext(() => guard(route, state));

  it('sends signed-out users to login', () => {
    expect(readUrl(run(roleGuard(ROLE_A)))).toBe(`/${AppRoute.Login}`);
    expect(readUrl(run(authGuard))).toBe(`/${AppRoute.Login}`);
  });

  it('sends users without the role home and lets users with it through', () => {
    signIn([ROLE_B]);
    expect(readUrl(run(roleGuard(ROLE_A)))).toBe('/');
    expect(run(roleGuard(ROLE_A, ROLE_B))).toBe(true);
  });

  it('lets only signed-out users reach guest pages', () => {
    expect(run(guestGuard)).toBe(true);
    signIn([ROLE_A]);
    expect(readUrl(run(guestGuard))).toBe('/');
  });
});
