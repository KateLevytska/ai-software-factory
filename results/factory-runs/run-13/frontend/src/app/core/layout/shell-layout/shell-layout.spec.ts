import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { Role, type Profile } from '@shared/api/generated/api-models';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { ProfileEndpoint } from '@shared/models/profile-endpoint.enum';
import { ProfileService } from '@shared/services/profile-service/profile-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { LAYOUT_TEXT } from '../layout.constants';
import { ShellLayout } from './shell-layout';

const PROFILE: Profile = {
  id: 'u-1',
  role: Role.Receptionist,
  firstName: 'Андрій',
  lastName: 'Мельник',
  email: 'andrii@hotel.ua',
  emailConfirmed: true,
  phone: null,
};

const SETTLE_ROUNDS = 3;

@Component({ template: '' })
class Blank {}

describe('ShellLayout', () => {
  let fixture: ComponentFixture<ShellLayout>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let session: SessionService;
  let router: Router;

  /** Lets timers and renders finish; not whenStable(), which waits for a GET /me still unanswered. */
  async function waitUntilSettled(): Promise<void> {
    for (let round = 0; round < SETTLE_ROUNDS; round++) {
      await new Promise(resolve => setTimeout(resolve));
      fixture.detectChanges();
      TestBed.tick();
    }
  }

  async function createShell(): Promise<void> {
    fixture = TestBed.createComponent(ShellLayout);
    element = fixture.nativeElement;
    // Not whenStable(): it waits for GET /me, which a test answers afterwards.
    fixture.detectChanges();
    TestBed.tick();
  }

  /** The user's panel in the open menu (below the menu's width the same panel is the menu's footer). */
  async function openMenu(): Promise<HTMLElement> {
    element.querySelector<HTMLButtonElement>(`button[aria-label="${MENU_TEXT.menu}"]`)?.click();
    await waitUntilSettled();
    return document.body.querySelector('[role="dialog"]') as HTMLElement;
  }

  beforeEach(async () => {
    // The mobile menu asks the browser whether the screen is a phone's.
    setFakeBrowserApis();
    clearStoredSession();
    await TestBed.configureTestingModule({
      imports: [ShellLayout],
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'profile', component: Blank },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    fixture.destroy();
    // The bell of a customer or a receptionist reads the unread count: its answer is not what these tests are about.
    http
      .match('/notifications/unread')
      .forEach(request => request.flush({ count: 0, latestId: null }));
    http.verify();
  });

  it('F-06 AC-1: frames the page with the design system’s page: the header, the main with the routed page, the footer', async () => {
    await createShell();
    const frame = element.querySelector('ht-page > div') as HTMLElement;
    // The frame is at least as tall as the screen, so a short page still reaches the footer.
    expect(frame.classList.contains('min-h-dvh')).toBe(true);
    expect(Array.from(frame.children).map(child => child.tagName)).toEqual([
      'HT-APP-HEADER',
      'MAIN',
      'HT-FOOTER',
    ]);
    expect(frame.querySelector('main router-outlet')).not.toBeNull();
    expect(frame.querySelector('ht-footer footer')).not.toBeNull();
  });

  it('F-15 AC-4: shows the header and the footer to a visitor and asks the API nothing', async () => {
    await createShell();

    expect(element.querySelector('header a[href="/login"]')?.textContent?.trim()).toBe(
      MENU_TEXT.signIn
    );
    expect(element.querySelector('ht-footer footer')).not.toBeNull();
    http.expectNone(() => true);
  });

  it('F-15 AC-2: shows the name, the role and the e-mail that GET /me answers, not the session’s older ones @BKG-AUTH-001', async () => {
    session.start(buildSession({}, Role.Customer));
    await createShell();
    http.expectOne(ProfileEndpoint.Own).flush(PROFILE);
    await fixture.whenStable();

    const dialog = await openMenu();
    const panel = dialog.querySelector('[data-pc-section="footer"]') as HTMLElement;

    expect(panel.textContent).toContain('Андрій Мельник (Рецепціоніст)');
    expect(panel.textContent).toContain('andrii@hotel.ua');
    expect(panel.textContent).not.toContain('Олена');
    expect(dialog.querySelector('[data-pc-section="content"]')?.textContent).toContain(
      'Бронювання'
    );
  });

  it('F-23 AC-2: shows the name a save of the profile answered at once, without reading GET /me again @BKG-AUTH-001', async () => {
    session.start(buildSession({}, Role.Customer));
    await createShell();
    http.expectOne(ProfileEndpoint.Own).flush(PROFILE);
    await fixture.whenStable();

    TestBed.inject(ProfileService)
      .update({ firstName: 'Марія', lastName: 'Мельник', phone: '' })
      .subscribe();
    const save = http.expectOne(ProfileEndpoint.Own);
    expect(save.request.method).toBe('PUT');
    save.flush({ ...PROFILE, firstName: 'Марія' });
    await fixture.whenStable();

    const dialog = await openMenu();
    const panel = dialog.querySelector('[data-pc-section="footer"]') as HTMLElement;
    expect(panel.textContent).toContain('Марія Мельник (Рецепціоніст)');
    expect(panel.textContent).not.toContain('Андрій');
  });

  it('F-23 AC-2: forgets a saved name when the person signs out, and shows the next person to sign in their own @BKG-AUTH-001', async () => {
    session.start(buildSession({}, Role.Customer));
    await createShell();
    http.expectOne(ProfileEndpoint.Own).flush(PROFILE);
    await fixture.whenStable();
    TestBed.inject(ProfileService)
      .update({ firstName: 'Марія', lastName: 'Мельник', phone: '' })
      .subscribe();
    http.expectOne(ProfileEndpoint.Own).flush({ ...PROFILE, firstName: 'Марія' });
    await fixture.whenStable();

    session.signOut().subscribe();
    http.expectOne(AuthEndpoint.SignOut).flush(null, { status: 204, statusText: 'No Content' });
    await waitUntilSettled();
    expect(element.querySelector(`button[aria-label="${MENU_TEXT.profileMenu}"]`)).toBeNull();
    expect(element.querySelector('header a[href="/login"]')).not.toBeNull();
    expect(TestBed.inject(ProfileService).saved()).toBeNull();

    const other = buildSession({}, Role.Customer);
    session.start({
      ...other,
      user: { ...other.user, id: 'u-2', firstName: 'Ірина', lastName: 'Бондар' },
    });
    await waitUntilSettled();
    http.expectOne(ProfileEndpoint.Own).flush({
      ...PROFILE,
      id: 'u-2',
      role: Role.Customer,
      firstName: 'Ірина',
      lastName: 'Бондар',
    });
    await waitUntilSettled();

    const panel = (await openMenu()).querySelector('[data-pc-section="footer"]') as HTMLElement;
    expect(panel.textContent).toContain('Ірина Бондар (Клієнт)');
    expect(panel.textContent).not.toContain('Марія');
  });

  it('F-15 AC-2: shows the session’s user until GET /me answers', async () => {
    session.start(buildSession({}, Role.Customer));
    await createShell();

    const dialog = await openMenu();

    expect(dialog.querySelector('[data-pc-section="footer"]')?.textContent).toContain(
      'Олена Коваль (Клієнт)'
    );
    http.expectOne(ProfileEndpoint.Own);
  });

  it('F-15 AC-2: keeps showing the session’s name, role and e-mail when GET /me answers 500', async () => {
    session.start(buildSession({}, Role.Customer));
    await createShell();
    http
      .expectOne(ProfileEndpoint.Own)
      .flush(null, { status: 500, statusText: 'Internal Server Error' });
    await waitUntilSettled();

    const dialog = await openMenu();
    const panel = dialog.querySelector('[data-pc-section="footer"]') as HTMLElement;

    expect(panel.textContent).toContain('Олена Коваль (Клієнт)');
    expect(panel.textContent).toContain('olena@mail.com');
    expect(element.querySelector(`button[aria-label="${MENU_TEXT.profileMenu}"]`)).not.toBeNull();
  });

  it('F-15 AC-2: keeps the header of the session’s user when GET /me cannot be reached', async () => {
    session.start(buildSession({}, Role.Receptionist));
    await createShell();
    http.expectOne(ProfileEndpoint.Own).error(new ProgressEvent('error'));
    await waitUntilSettled();

    const dialog = await openMenu();

    expect(dialog.querySelector('[data-pc-section="footer"]')?.textContent).toContain(
      'Олена Коваль (Рецепціоніст)'
    );
    expect(dialog.querySelector('[data-pc-section="content"]')?.textContent).toContain(
      'Бронювання'
    );
  });

  it('F-15 AC-3: signing out ends the session on the API and shows / with the visitor’s menu', async () => {
    session.start(buildSession({}, Role.Receptionist));
    await router.navigateByUrl('/profile');
    await createShell();
    http.expectOne(ProfileEndpoint.Own).flush(PROFILE);
    await fixture.whenStable();

    const dialog = await openMenu();
    dialog.querySelector<HTMLButtonElement>('[data-pc-section="footer"] button')?.click();
    const request = http.expectOne(AuthEndpoint.SignOut);
    expect(request.request.method).toBe('POST');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await waitUntilSettled();

    expect(router.url).toBe('/');
    expect(session.isSignedIn()).toBe(false);
    expect(element.querySelector(`button[aria-label="${MENU_TEXT.profileMenu}"]`)).toBeNull();
    expect(element.querySelector('header a[href="/login"]')?.textContent?.trim()).toBe(
      MENU_TEXT.signIn
    );
    expect(
      [...element.querySelectorAll('header nav ht-nav-link a')].map(link =>
        link.textContent?.trim()
      )
    ).toEqual([LAYOUT_TEXT.home, LAYOUT_TEXT.hotels]);
  });

  it('F-15 AC-3: when the API refuses to sign out the person still leaves to / and is told', async () => {
    const showError = vi.spyOn(TestBed.inject(ToastService), 'showError');
    session.start(buildSession({}, Role.Customer));
    await router.navigateByUrl('/profile');
    await createShell();
    http.expectOne(ProfileEndpoint.Own).flush(PROFILE);
    await fixture.whenStable();

    const dialog = await openMenu();
    dialog.querySelector<HTMLButtonElement>('[data-pc-section="footer"] button')?.click();
    http
      .expectOne(AuthEndpoint.SignOut)
      .flush(null, { status: 500, statusText: 'Internal Server Error' });
    await waitUntilSettled();

    expect(showError).toHaveBeenCalledWith(LAYOUT_TEXT.signOutFailed);
    expect(session.isSignedIn()).toBe(false);
    expect(router.url).toBe('/');
  });
});
