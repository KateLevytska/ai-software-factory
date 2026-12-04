import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { AppRoute } from '@core/routing/app-route.enum';
import { Role } from '@shared/api/generated/api-models';
import { routes } from './app.routes';

describe('routes', () => {
  let router: Router;
  let session: SessionService;

  beforeEach(() => {
    clearStoredSession();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter(routes)] });
    router = TestBed.inject(Router);
    session = TestBed.inject(SessionService);
  });

  const open = async (url: string) => {
    await router.navigateByUrl(url);
    return router.url;
  };

  it('F-02 AC-1: leads /profile, /reception and /admin/hotels to /login with the return path @BKG-AUTH-001', async () => {
    expect(await open('/profile')).toBe('/login?returnUrl=%2Fprofile');
    expect(await open('/reception')).toBe('/login?returnUrl=%2Freception');
    expect(await open('/admin/hotels')).toBe('/login?returnUrl=%2Fadmin%2Fhotels');
  });

  it('F-02 AC-2: leads a customer from another role’s page, /login and /register to /profile @BKG-AUTH-001', async () => {
    session.start(buildSession({}, Role.Customer));
    expect(await open('/reception')).toBe('/profile');
    expect(await open('/admin/hotels')).toBe('/profile');
    expect(await open('/login')).toBe('/profile');
    expect(await open('/register')).toBe('/profile');
  });

  it('F-02 AC-2: leads a receptionist to /reception and keeps them out of the admin’s area @BKG-AUTH-001', async () => {
    session.start(buildSession({}, Role.Receptionist));
    expect(await open('/admin/hotels')).toBe('/reception');
    expect(await open('/login')).toBe('/reception');
    expect(await open('/profile')).toBe('/profile');
  });

  it('F-02 AC-2: leads an admin to /admin/hotels and keeps them out of the front desk @BKG-AUTH-001', async () => {
    session.start(buildSession({}, Role.Admin));
    expect(await open('/reception')).toBe('/admin/hotels');
    expect(await open('/register')).toBe('/admin/hotels');
    expect(await open('/admin/hotels')).toBe('/admin/hotels');
  });

  it('F-29 AC-5: a customer and an admin who open /reception with a filter are led to their own area, not to the front desk @BKG-AUTH-001', async () => {
    session.start(buildSession({}, Role.Customer));
    expect(await open('/reception?bookingId=b-1')).toBe('/profile');
    session.start(buildSession({}, Role.Admin));
    expect(await open('/reception?guest=Ол')).toBe('/admin/hotels');
  });

  it('F-15 AC-4: puts every page but sign-in, registration and the invitation inside the shell with the header and the footer', () => {
    const shell = routes.find(route => route.path === AppRoute.Home);
    const outside = routes.filter(route => route !== shell).map(route => route.path);

    expect(outside).toEqual([
      AppRoute.Login,
      AppRoute.Register,
      AppRoute.Invitation,
      AppRoute.PasswordReset,
    ]);
    expect(shell?.children?.map(route => route.path)).toEqual(
      expect.arrayContaining([
        AppRoute.Hotels,
        AppRoute.Profile,
        AppRoute.Reception,
        AppRoute.AdminHotels,
        AppRoute.AdminStaff,
        AppRoute.AdminReports,
        AppRoute.NotFound,
      ])
    );
  });

  it('F-15 AC-1: keeps the admin’s staff and reports to admins, as the header shows them @BKG-AUTH-001', async () => {
    expect(await open('/admin/staff')).toBe('/login?returnUrl=%2Fadmin%2Fstaff');
    expect(await open('/admin/reports')).toBe('/login?returnUrl=%2Fadmin%2Freports');
    session.start(buildSession({}, Role.Receptionist));
    expect(await open('/admin/staff')).toBe('/reception');
    expect(await open('/admin/reports')).toBe('/reception');
    session.start(buildSession({}, Role.Admin));
    expect(await open('/admin/staff')).toBe('/admin/staff');
    expect(await open('/admin/reports')).toBe('/admin/reports');
  });

  it('F-02 AC-2: opens the sign-in and registration pages to a signed-out visitor', async () => {
    expect(await open('/login')).toBe('/login');
    expect(await open('/register')).toBe('/register');
  });
});
