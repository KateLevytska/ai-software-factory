import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import type { Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AppRoute } from '@core/routing/app-route.enum';
import { Role, RoomCategory, type AdminRoom } from '@shared/api/generated/api-models';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { CONFIRM_DIALOG_TEXT } from '@shared/ui/confirm-dialog/confirm-dialog.constants';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { AdminRoomsPage } from './admin-rooms-page';
import { ADMIN_ROOMS_TEXT } from './models/admin-rooms.constants';

const buildRoom = (overrides: Partial<AdminRoom> = {}): AdminRoom => ({
  id: 'r-1',
  hotelId: 'h-1',
  name: 'Стандарт 101',
  category: RoomCategory.Double,
  roomsCount: 1,
  capacity: 2,
  area: 25,
  features: [],
  description: '',
  pricePerNight: { amount: 2200, currency: PRODUCT_CONFIG.identity.currency },
  photos: [],
  ...overrides,
});
const buildPage = (items: AdminRoom[]) => ({ items, total: items.length, page: 0, size: 100 });
const isList = (request: { url: string }): boolean => request.url === '/admin/hotels/h-1/rooms';

class FakeToast {
  readonly successes: { summary: string; detail?: string }[] = [];
  readonly errors: { summary: string; detail?: string }[] = [];
  showSuccess(summary: string, options: { detail?: string } = {}): void {
    this.successes.push({ summary, ...options });
  }
  showError(summary: string, options: { detail?: string } = {}): void {
    this.errors.push({ summary, ...options });
  }
}

describe('AdminRoomsPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let toast: FakeToast;

  const waitUntilSettled = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  };
  const findButton = (root: ParentNode, name: string): HTMLButtonElement | undefined =>
    [...root.querySelectorAll('button')].find(
      button => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === name
    );
  const readDialog = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');

  /** Opens the page of hotel h-1 and answers the hotel's name; the list's request is returned unanswered. */
  async function open() {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/hotels/h-1/rooms', AdminRoomsPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.expectOne('/admin/hotels/h-1').flush({ id: 'h-1', name: 'Forest Lodge' });
    return http.expectOne(isList);
  }
  async function openLoaded(rooms = [buildRoom()]) {
    (await open()).flush(buildPage(rooms));
    await waitUntilSettled();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    toast = new FakeToast();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        { provide: ToastService, useValue: toast },
        provideRouter(
          [{ path: 'admin/hotels/:hotelId/rooms', component: AdminRoomsPage }],
          withComponentInputBinding()
        ),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
    http.verify();
  });

  it('F-35 AC-1: shows the hotel’s rooms by name with category, guests, area and the price per night, and the ways to add and change', async () => {
    await openLoaded([
      buildRoom(),
      buildRoom({ id: 'r-2', name: 'Люкс 204', category: RoomCategory.Suite, capacity: 4 }),
    ]);

    const rows = [...element.querySelectorAll('article')];
    expect(rows.map(row => row.querySelector('h2')?.textContent?.trim())).toEqual([
      'Стандарт 101',
      'Люкс 204',
    ]);
    const first = rows[0]!.textContent!.replace(/\s/g, ' ');
    expect(first).toContain('Двомісний');
    expect(first).toContain('2 гості');
    expect(first).toContain('25 м²');
    expect(first).toContain('2 200 ₴ за ніч');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe(ADMIN_ROOMS_TEXT.title);
    expect(element.textContent).toContain('Forest Lodge');
    expect(element.querySelector('[role="status"]')?.textContent?.replace(/\s/g, ' ').trim()).toBe(
      '2 номери'
    );
    const hrefs = [...rows[0]!.querySelectorAll('a')].map(link => link.getAttribute('href'));
    expect(hrefs).toEqual(['/admin/rooms/r-1']);
    const add = [...element.querySelectorAll('a')].find(link =>
      link.textContent?.includes(ADMIN_ROOMS_TEXT.add)
    );
    expect(add?.getAttribute('href')).toBe('/admin/hotels/h-1/rooms/new');
    expect(element.textContent).not.toMatch(/архів/i);
  });

  it('F-35 AC-1: names every action with its room, so two rows never have two buttons with one name', async () => {
    await openLoaded([buildRoom(), buildRoom({ id: 'r-2', name: 'Люкс 204' })]);

    const names = [...element.querySelectorAll('article a, article button')].map(control =>
      control.getAttribute('aria-label')
    );
    expect(names).toEqual([
      'Змінити Стандарт 101',
      'Видалити Стандарт 101',
      'Змінити Люкс 204',
      'Видалити Люкс 204',
    ]);
  });

  it('F-35 AC-1: a hotel without rooms shows the empty state with «Додати»; a failed read shows its error and a retry', async () => {
    (await open()).flush(buildPage([]));
    await waitUntilSettled();
    expect(element.textContent).toContain(ADMIN_ROOMS_TEXT.emptyTitle);
    expect(element.textContent).toContain(ADMIN_ROOMS_TEXT.add);
  });

  it('F-35 AC-1: a failed read says what failed and «Повторити» reads again', async () => {
    (await open()).flush({}, { status: 500, statusText: 'x' });
    await waitUntilSettled();
    expect(element.textContent).toContain(ADMIN_ROOMS_TEXT.errorTitle);

    findButton(element, ADMIN_ROOMS_TEXT.retry)!.click();
    await waitUntilSettled();
    http.expectOne(isList).flush(buildPage([buildRoom()]));
    await waitUntilSettled();

    expect(element.textContent).toContain('Стандарт 101');
  });

  it('F-35 AC-1: an unknown hotel (404) says so with a way back, not a retry', async () => {
    (await open()).flush({}, { status: 404, statusText: 'x' });
    await waitUntilSettled();

    expect(element.textContent).toContain(ADMIN_ROOMS_TEXT.notFoundTitle);
    expect(element.textContent).not.toContain(ADMIN_ROOMS_TEXT.errorTitle);
    expect(findButton(element, ADMIN_ROOMS_TEXT.retry)).toBeUndefined();
  });

  it('F-35 AC-5: asks before deleting, and closing the question deletes nothing @BKG-RES-003', async () => {
    await openLoaded();

    findButton(element, 'Видалити Стандарт 101')!.click();
    await waitUntilSettled();
    const dialog = readDialog()!;
    expect(dialog.textContent).toContain(ADMIN_ROOMS_TEXT.questionTitle);
    expect(dialog.textContent).toContain('Стандарт 101');

    findButton(dialog, CONFIRM_DIALOG_TEXT.cancel)!.click();
    await waitUntilSettled();

    expect(http.match(request => request.method === 'DELETE')).toHaveLength(0);
    expect(element.textContent).toContain('Стандарт 101');
    expect(toast.successes).toEqual([]);
  });

  it('F-35 AC-5: a confirmed deletion sends DELETE, says so and reads the list again without the room @BKG-RES-003', async () => {
    await openLoaded([buildRoom(), buildRoom({ id: 'r-2', name: 'Люкс 204' })]);

    findButton(element, 'Видалити Стандарт 101')!.click();
    await waitUntilSettled();
    findButton(readDialog()!, ADMIN_ROOMS_TEXT.remove)!.click();
    const request = http.expectOne('/admin/rooms/r-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await waitUntilSettled();
    http.expectOne(isList).flush(buildPage([buildRoom({ id: 'r-2', name: 'Люкс 204' })]));
    await waitUntilSettled();

    expect(toast.successes).toEqual([
      { summary: ADMIN_ROOMS_TEXT.deletedTitle, detail: ADMIN_ROOMS_TEXT.deleted('Стандарт 101') },
    ]);
    expect(element.textContent).not.toContain('Стандарт 101');
    expect(element.textContent).toContain('Люкс 204');
  });

  it('F-35 AC-5: a 409 says the room has bookings not over yet, and the room stays @BKG-RES-003', async () => {
    await openLoaded();

    findButton(element, 'Видалити Стандарт 101')!.click();
    await waitUntilSettled();
    findButton(readDialog()!, ADMIN_ROOMS_TEXT.remove)!.click();
    http
      .expectOne('/admin/rooms/r-1')
      .flush({ rule: 'BKG-RES-003', detail: 'x' }, { status: 409, statusText: 'Conflict' });
    await waitUntilSettled();

    expect(toast.errors).toEqual([
      {
        summary: ADMIN_ROOMS_TEXT.refusedTitle,
        detail: ADMIN_ROOMS_TEXT.refused('Стандарт 101'),
      },
    ]);
    expect(toast.successes).toEqual([]);
    expect(element.textContent).toContain('Стандарт 101');
  });
});

describe("The routes of the admin's rooms", () => {
  const ROOM_ROUTES = [AppRoute.AdminHotelRooms, AppRoute.AdminRoomNew, AppRoute.AdminRoomEdit];
  const findRoute = (path: AppRoute): Routes[number] => {
    const shell = routes.find(route => route.path === AppRoute.Home && route.children);
    return shell!.children!.find(route => route.path === path)!;
  };

  /** The real route's guard, with an empty page for each area a guard may lead to. */
  async function openAs(role: Role, path: AppRoute, url: string): Promise<string> {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path, canActivate: findRoute(path).canActivate, children: [] },
          { path: AppRoute.Profile, children: [] },
          { path: AppRoute.Reception, children: [] },
        ]),
      ],
    });
    clearStoredSession();
    TestBed.inject(SessionService).start(buildSession({}, role));
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    return router.url;
  }

  it('F-35 AC-1: leads a customer and a receptionist away from every page of the rooms @BKG-AUTH-001', async () => {
    expect(await openAs(Role.Customer, ROOM_ROUTES[0]!, '/admin/hotels/h-1/rooms')).toBe(
      '/profile'
    );
  });

  it('F-35 AC-1: leads a receptionist to the front desk from the form of a new room @BKG-AUTH-001', async () => {
    expect(await openAs(Role.Receptionist, ROOM_ROUTES[1]!, '/admin/hotels/h-1/rooms/new')).toBe(
      '/reception'
    );
  });

  it('F-35 AC-1: lets an admin into the form of a room, which asks before it is left @BKG-AUTH-001', async () => {
    const route = findRoute(AppRoute.AdminRoomEdit);

    expect(await openAs(Role.Admin, AppRoute.AdminRoomEdit, '/admin/rooms/r-1')).toBe(
      '/admin/rooms/r-1'
    );
    expect(route.canDeactivate).toHaveLength(1);
  });
});
