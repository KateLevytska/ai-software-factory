import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import type { Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { UserRole } from '@core/auth/user-role.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { buildSession } from '@core/auth/testing/build-session';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AppRoute } from '@core/routing/app-route.enum';
import { Role } from '@shared/api/generated/api-models';
import type { AdminHotelRow } from '@shared/api/generated/api-models';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { CONFIRM_DIALOG_TEXT } from '@shared/ui/confirm-dialog/confirm-dialog.constants';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { AdminHotelsPage } from './admin-hotels-page';
import { AdminHotelsEndpoint } from '@shared/models/admin-hotels-endpoint.enum';
import { ADMIN_HOTELS_TEXT } from './models/admin-hotels.constants';

const PAGE_SIZE = PRODUCT_CONFIG.domain.pages.hotels;
const buildRow = (overrides: Partial<AdminHotelRow> = {}): AdminHotelRow => ({
  id: 'h-1',
  name: 'Forest Lodge',
  city: 'Яремче',
  country: 'Україна',
  stars: 4,
  roomsCount: 12,
  ...overrides,
});
const buildPage = (items: AdminHotelRow[], total = items.length, page = 0) => ({
  items,
  total,
  page,
  size: PAGE_SIZE,
});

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

describe('AdminHotelsPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let toast: FakeToast;

  const isList = (request: { url: string }): boolean => request.url === AdminHotelsEndpoint.List;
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

  /** Opens the page at an address and gives the list's request, still unanswered. */
  async function open(url = '/admin/hotels') {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, AdminHotelsPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    return http.expectOne(isList);
  }

  async function openLoaded(rows = [buildRow()], total = rows.length) {
    const request = await open();
    request.flush(buildPage(rows, total));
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
          [{ path: 'admin/hotels', component: AdminHotelsPage }],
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

  it('F-33 AC-1: shows the hotels in the API order with place, stars, rooms and the ways to add, open the rooms and change', async () => {
    await openLoaded(
      [buildRow(), buildRow({ id: 'h-2', name: 'City Garden', roomsCount: 1, stars: 3 })],
      24
    );

    const rows = [...element.querySelectorAll('article')];
    expect(rows.map(row => row.querySelector('h2')?.textContent?.trim())).toEqual([
      'Forest Lodge',
      'City Garden',
    ]);
    expect(rows[0]?.textContent).toContain('Яремче, Україна');
    expect(rows[0]?.textContent).toContain('4 зірки');
    expect(rows[0]?.textContent).toContain('12 номерів');
    expect(rows[1]?.textContent).toContain('1 номер');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe(ADMIN_HOTELS_TEXT.title);
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe('24 готелі');
    const hrefs = [...rows[0]!.querySelectorAll('a')].map(link => link.getAttribute('href'));
    expect(hrefs).toEqual(['/admin/hotels/h-1/rooms', '/admin/hotels/h-1']);
    const add = [...element.querySelectorAll('a')].find(link =>
      link.textContent?.includes('Додати')
    );
    expect(add?.getAttribute('href')).toBe(`/${AppRoute.AdminHotelNew}`);
    expect(element.textContent).not.toMatch(/архів/i);
  });

  it('F-33 AC-1: names every action with its hotel, so two rows never have two buttons with one name', async () => {
    await openLoaded([buildRow(), buildRow({ id: 'h-2', name: 'City Garden' })]);

    const names = [...element.querySelectorAll('article a, article button')].map(control =>
      control.getAttribute('aria-label')
    );
    expect(names).toEqual([
      'Номери Forest Lodge',
      'Змінити Forest Lodge',
      'Видалити Forest Lodge',
      'Номери City Garden',
      'Змінити City Garden',
      'Видалити City Garden',
    ]);
  });

  it('F-33 AC-1: shows the page the URL names and asks the API for it, counted from 0', async () => {
    const request = await open('/admin/hotels?page=2');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(buildPage([buildRow()], PAGE_SIZE + 1, 1));
    await waitUntilSettled();

    expect(element.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('2');
  });

  it('F-33 AC-1: a page of the pager opens that page of the list', async () => {
    await openLoaded([buildRow()], PAGE_SIZE * 2);
    const router = TestBed.inject(Router);

    const second = [...element.querySelectorAll('nav button')].find(
      button => button.textContent?.trim() === '2'
    ) as HTMLButtonElement;
    second.click();
    await waitUntilSettled();

    expect(router.url).toBe('/admin/hotels?page=2');
    http.expectOne(isList).flush(buildPage([buildRow()], PAGE_SIZE * 2, 1));
  });

  it('F-33 AC-2: asks before deleting, and closing the question deletes nothing @BKG-RES-003', async () => {
    await openLoaded();

    findButton(element, 'Видалити Forest Lodge')!.click();
    await waitUntilSettled();
    const dialog = readDialog()!;
    expect(dialog.textContent).toContain(ADMIN_HOTELS_TEXT.questionTitle);
    expect(dialog.textContent).toContain('Forest Lodge');

    findButton(dialog, CONFIRM_DIALOG_TEXT.cancel)!.click();
    await waitUntilSettled();

    expect(http.match(request => request.method === 'DELETE')).toHaveLength(0);
    expect(element.textContent).toContain('Forest Lodge');
    expect(toast.successes).toEqual([]);
  });

  it('F-33 AC-2: a confirmed deletion sends DELETE, says so and reads the list again without the hotel @BKG-RES-003', async () => {
    await openLoaded([buildRow(), buildRow({ id: 'h-2', name: 'City Garden' })]);

    findButton(element, 'Видалити Forest Lodge')!.click();
    await waitUntilSettled();
    findButton(readDialog()!, ADMIN_HOTELS_TEXT.remove)!.click();
    const request = http.expectOne('/admin/hotels/h-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await waitUntilSettled();

    expect(toast.successes).toEqual([
      {
        summary: ADMIN_HOTELS_TEXT.deletedTitle,
        detail: ADMIN_HOTELS_TEXT.deleted('Forest Lodge'),
      },
    ]);
    http.expectOne(isList).flush(buildPage([buildRow({ id: 'h-2', name: 'City Garden' })]));
    await waitUntilSettled();
    expect(element.textContent).not.toContain('Forest Lodge');
    expect(element.textContent).toContain('City Garden');
    expect(readDialog()).toBeNull();
  });

  it('F-33 AC-2: a 409 says the hotel has bookings not over yet, closes the question and keeps the hotel @BKG-RES-003', async () => {
    await openLoaded();

    findButton(element, 'Видалити Forest Lodge')!.click();
    await waitUntilSettled();
    findButton(readDialog()!, ADMIN_HOTELS_TEXT.remove)!.click();
    http.expectOne('/admin/hotels/h-1').flush(
      {
        type: 'about:blank',
        title: 'Conflict',
        status: 409,
        detail: 'English detail',
        rule: 'BKG-RES-003',
      },
      { status: 409, statusText: 'Conflict' }
    );
    await waitUntilSettled();

    expect(toast.errors).toEqual([
      {
        summary: ADMIN_HOTELS_TEXT.refusedTitle,
        detail: ADMIN_HOTELS_TEXT.refused('Forest Lodge'),
      },
    ]);
    expect(toast.errors[0]?.detail).not.toContain('English detail');
    expect(readDialog()).toBeNull();
    expect(element.textContent).toContain('Forest Lodge');
    expect(http.match(isList)).toHaveLength(0);
  });

  it('F-33 AC-3: shows a status with a hidden label and skeleton rows while loading', async () => {
    const request = await open();

    const status = element.querySelector('[role="status"]');
    expect(status?.querySelector('.sr-only')?.textContent).toBe(ADMIN_HOTELS_TEXT.loading);
    expect(status?.querySelectorAll(':scope > ht-skeleton-card')).toHaveLength(3);
    request.flush(buildPage([]));
  });

  it("F-33 AC-1: lies on the brand's profile photo, a decorative image of the backdrop", async () => {
    const request = await open();
    request.flush(buildPage([]));
    await waitUntilSettled();

    const photo = element.querySelector('ht-photo-backdrop img[slot="photo"]');
    expect(photo?.getAttribute('alt')).toBe('');
    expect(photo?.getAttribute('src')).toContain('profile-background');
  });

  it('F-33 AC-3: says there is no hotel yet and offers «Додати» when the list is empty', async () => {
    const request = await open();
    request.flush(buildPage([]));
    await waitUntilSettled();

    expect(element.textContent).toContain(ADMIN_HOTELS_TEXT.emptyTitle);
    const add = [...element.querySelectorAll('a')].find(link =>
      link.textContent?.includes('Додати')
    );
    expect(add?.getAttribute('href')).toBe(`/${AppRoute.AdminHotelNew}`);
    expect(element.querySelector('article')).toBeNull();
  });

  it('F-33 AC-3: shows its own message when the request fails and loads again on «Повторити»', async () => {
    const request = await open();
    request.flush(null, { status: 500, statusText: 'Server Error' });
    await waitUntilSettled();

    expect(element.textContent).toContain(ADMIN_HOTELS_TEXT.errorTitle);
    expect(element.textContent).not.toContain('Server Error');
    findButton(element, ADMIN_HOTELS_TEXT.retry)!.click();
    TestBed.tick();
    const again = http.expectOne(isList);
    again.flush(buildPage([buildRow()]));
    await waitUntilSettled();

    expect(element.textContent).toContain('Forest Lodge');
    expect(element.textContent).not.toContain(ADMIN_HOTELS_TEXT.errorTitle);
  });
});

describe("The route of the admin's hotels", () => {
  const findAdminRoute = (): Routes[number] => {
    const shell = routes.find(route => route.path === AppRoute.Home && route.children);
    return shell!.children!.find(route => route.path === AppRoute.AdminHotels)!;
  };

  /** The real route's guard, with an empty page for each area a guard may lead to. */
  async function openAs(role: Role): Promise<string> {
    const adminRoute = findAdminRoute();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: AppRoute.AdminHotels, canActivate: adminRoute.canActivate, children: [] },
          { path: AppRoute.Profile, children: [] },
          { path: AppRoute.Reception, children: [] },
        ]),
      ],
    });
    clearStoredSession();
    TestBed.inject(SessionService).start(buildSession({}, role));
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/admin/hotels');
    return router.url;
  }

  it('F-33 AC-3: leads a customer to their profile @BKG-AUTH-001', async () => {
    expect(await openAs(Role.Customer)).toBe('/profile');
  });

  it('F-33 AC-3: leads a receptionist to the front desk @BKG-AUTH-001', async () => {
    expect(await openAs(Role.Receptionist)).toBe('/reception');
  });

  it('F-33 AC-3: lets an admin in and loads the page lazily @BKG-AUTH-001', async () => {
    expect(await openAs(Role.Admin)).toBe('/admin/hotels');
    const loaded = await (findAdminRoute().loadComponent as () => Promise<unknown>)();
    expect(loaded).toBe(AdminHotelsPage);
    expect(UserRole.Admin).toBe(Role.Admin);
  });
});
