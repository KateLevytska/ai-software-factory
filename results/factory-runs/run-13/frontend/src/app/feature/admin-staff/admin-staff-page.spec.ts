import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import type { Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AppRoute } from '@core/routing/app-route.enum';
import { Role, StaffRole, StaffStatus, type StaffMember } from '@shared/api/generated/api-models';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AdminStaffPage } from './admin-staff-page';
import { STAFF_REFUSAL_TEXT } from './models/admin-staff.constants';
import { StaffEndpoint } from './models/staff-endpoint.enum';

const SELF_ID = 'u-1';
const SEARCH_WAIT_MS = 400;
const buildMember = (overrides: Partial<StaffMember> = {}): StaffMember => ({
  id: 'r-1',
  firstName: 'Марія',
  lastName: 'Коваль',
  email: 'maria@mail.com',
  role: StaffRole.Receptionist,
  hotels: [{ id: 'h-1', name: 'Forest Lodge' }],
  createdAt: '2026-11-03T10:00:00Z',
  status: StaffStatus.Active,
  lastSignInAt: '2026-12-01T10:00:00Z',
  ...overrides,
});
const SELF = buildMember({
  id: SELF_ID,
  firstName: 'Олена',
  lastName: 'Коваль',
  email: 'olena@mail.com',
  role: StaffRole.Admin,
  hotels: [],
});
const buildPage = (items: StaffMember[], total = items.length) => ({
  items,
  total,
  page: 0,
  size: PRODUCT_CONFIG.domain.pages.staff,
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

describe('AdminStaffPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let toast: FakeToast;

  const isList = (request: { url: string }): boolean => request.url === StaffEndpoint.List;
  const waitForView = async (): Promise<void> => {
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
  const type = async (input: HTMLInputElement, value: string): Promise<void> => {
    Object.assign(input, { value });
    input.dispatchEvent(new Event('input'));
    await waitForView();
  };
  const chooseOption = async (root: ParentNode, name: string): Promise<void> => {
    (root.querySelector('[role="combobox"]') as HTMLElement).click();
    await waitForView();
    [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
      .find(option => option.textContent?.trim() === name)
      ?.click();
    await waitForView();
  };

  async function open(items = [SELF, buildMember()], total = items.length): Promise<void> {
    clearStoredSession();
    TestBed.inject(SessionService).start(buildSession({}, Role.Admin));
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/staff', AdminStaffPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.expectOne(isList).flush(buildPage(items, total));
    await waitForView();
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
          [{ path: 'admin/staff', component: AdminStaffPage }],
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

  it('F-36 AC-1: shows the accounts with name, e-mail, role, hotel, date, status and last sign-in in words, the signed-in admin marked @BKG-STAFF-001', async () => {
    await open([
      SELF,
      buildMember({
        id: 'r-2',
        firstName: null,
        lastName: null,
        status: StaffStatus.Invited,
        lastSignInAt: null,
      }),
    ]);

    const rows = [...element.querySelectorAll('tbody tr')].map(row =>
      (row.textContent ?? '').replace(/\s+/g, ' ')
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('Олена Коваль (ви)');
    expect(rows[0]).toContain('Адміністратор');
    expect(rows[0]).toContain('Активний');
    expect(rows[1]).toContain('Ще не вказано');
    expect(rows[1]).toContain('Forest Lodge');
    expect(rows[1]).toContain('Запрошений');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Співробітники');
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe('2 співробітники');
  });

  it('F-36 AC-1: opens sorted by name ascending: the header says so and the first request asks for it', async () => {
    clearStoredSession();
    TestBed.inject(SessionService).start(buildSession({}, Role.Admin));
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/staff', AdminStaffPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    const first = http.expectOne(isList);
    expect(first.request.params.get('sort')).toBe('name,asc');
    first.flush(buildPage([buildMember()]));
    await waitForView();

    const nameHeader = findButton(element, "Ім'я")?.closest('th');
    expect(nameHeader?.getAttribute('aria-sort')).toBe('ascending');
    expect(nameHeader?.querySelector('ht-icon')).not.toBeNull();

    findButton(element, "Ім'я")?.click();
    await waitForView();
    expect(http.expectOne(isList).request.params.get('sort')).toBe('name,desc');
  });

  it('F-36 AC-1: the search asks the server for the typed text', async () => {
    await open();

    await type(element.querySelector<HTMLInputElement>('[role="search"] input')!, 'maria');
    await new Promise(resolve => setTimeout(resolve, SEARCH_WAIT_MS));
    TestBed.tick();
    const searched = http.expectOne(isList);
    expect(searched.request.params.get('query')).toBe('maria');
    searched.flush(buildPage([buildMember()]));
    await waitForView();
  });

  it('F-36 AC-1: the sort and the status filter ask the server again from the first page (page 0)', async () => {
    await open();

    findButton(element, 'Додано')?.click();
    await waitForView();
    const sorted = http.expectOne(isList);
    expect(sorted.request.params.get('sort')).toBe('createdAt,asc');
    expect(sorted.request.params.get('page')).toBe('0');
    sorted.flush(buildPage([buildMember()]));
    await waitForView();

    await chooseOption(
      element.querySelector('[role="search"]')!.parentElement!.querySelector('[role="search"]')!
        .lastElementChild!,
      'Заблокований'
    );
    const filtered = http.expectOne(isList);
    expect(filtered.request.params.getAll('status')).toEqual(['BLOCKED']);
    expect(filtered.request.params.get('page')).toBe('0');
    filtered.flush(buildPage([]));
    await waitForView();
    expect(element.textContent).toContain('Нікого не знайдено');
    expect(findButton(element, 'Скинути')).toBeDefined();
  });

  it('F-36 AC-3: the archive tab lists the archive with no choice and no action', async () => {
    await open();

    [...element.querySelectorAll<HTMLElement>('[role="tab"]')]
      .find(tab => tab.textContent?.includes('Архів'))
      ?.click();
    await waitForView();
    const request = http.expectOne(isList);
    expect(request.request.params.get('archived')).toBe('true');
    request.flush(buildPage([buildMember({ status: StaffStatus.Archived })]));
    await waitForView();

    expect(element.querySelector('input[type="checkbox"]')).toBeNull();
    expect(findButton(element, 'Додати')).toBeUndefined();
    expect(element.textContent).toContain('Архівований');
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe('1 акаунт в архіві');
  });

  it('F-36 AC-1: a failed read says so and the retry reads again', async () => {
    clearStoredSession();
    TestBed.inject(SessionService).start(buildSession({}, Role.Admin));
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/staff', AdminStaffPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http
      .expectOne(isList)
      .flush({ title: 'x', status: 500 }, { status: 500, statusText: 'Server' });
    await waitForView();
    expect(element.textContent).toContain('Не вдалося завантажити співробітників');

    findButton(element, 'Повторити')?.click();
    await waitForView();
    http.expectOne(isList).flush(buildPage([buildMember()]));
    await waitForView();
    expect(element.querySelectorAll('tbody tr')).toHaveLength(1);
  });

  const openDialog = async (): Promise<HTMLElement> => {
    findButton(element, 'Додати')?.click();
    await waitForView();
    http
      .expectOne(request => request.url === StaffEndpoint.Hotels)
      .flush({ items: [], total: 0, page: 0, size: 100 });
    await waitForView();
    return readDialog()!;
  };

  it('F-36 AC-2: a malformed e-mail shows its error, keeps «Додати» off and sends nothing @BKG-AUTH-002', async () => {
    await open();
    const dialog = await openDialog();

    await type(dialog.querySelector<HTMLInputElement>('input[type="email"]')!, 'guest@hotel');
    dialog.querySelector<HTMLInputElement>('input[type="email"]')!.dispatchEvent(new Event('blur'));
    await waitForView();

    expect(dialog.textContent).toContain('Вкажіть e-mail у форматі');
    expect(findButton(dialog, 'Додати')?.disabled).toBe(true);
    http.expectNone(request => request.method === 'POST');
  });

  it('F-36 AC-2: an admin is added as invited, the list is read again and a toast says so @BKG-STAFF-001', async () => {
    await open();
    const dialog = await openDialog();
    await type(
      dialog.querySelector<HTMLInputElement>('input[type="email"]')!,
      'new.staff@mail.com'
    );
    await chooseOption(dialog.querySelector('ht-select-field')!, 'Адміністратор');

    findButton(dialog, 'Додати')?.click();
    await waitForView();
    const post: TestRequest = http.expectOne(
      request => isList(request) && request.method === 'POST'
    );
    expect(post.request.body).toEqual({ email: 'new.staff@mail.com', role: StaffRole.Admin });
    post.flush(
      buildMember({ id: 'r-9', email: 'new.staff@mail.com', status: StaffStatus.Invited }),
      {
        status: 201,
        statusText: 'Created',
      }
    );
    await waitForView();

    expect(toast.successes[0]?.summary).toBe('Запрошення надіслано');
    expect(toast.successes[0]?.detail).toContain('new.staff@mail.com');
    http
      .expectOne(request => isList(request) && request.method === 'GET')
      .flush(buildPage([SELF, buildMember()]));
    await waitForView();
    expect(readDialog()).toBeNull();
  });

  it('F-36 AC-2: a receptionist is added with the hotel chosen from the list @BKG-STAFF-001', async () => {
    await open();
    findButton(element, 'Додати')?.click();
    await waitForView();
    http
      .expectOne(request => request.url === StaffEndpoint.Hotels)
      .flush({
        items: [
          {
            id: 'h-1',
            name: 'Forest Lodge',
            city: 'Яремче',
            country: 'Україна',
            stars: 4,
            roomsCount: 2,
          },
        ],
        total: 1,
        page: 0,
        size: 100,
      });
    await waitForView();
    const dialog = readDialog()!;
    await type(
      dialog.querySelector<HTMLInputElement>('input[type="email"]')!,
      'new.staff@mail.com'
    );
    expect(dialog.querySelectorAll('[role="combobox"]')).toHaveLength(1);
    await chooseOption(dialog.querySelector('ht-select-field')!, 'Рецепціоніст');
    expect(dialog.querySelectorAll('[role="combobox"]')).toHaveLength(2);
    expect(findButton(dialog, 'Додати')?.disabled).toBe(true);
    await chooseOption(dialog.querySelectorAll('ht-select-field')[1]!, 'Forest Lodge');

    findButton(dialog, 'Додати')?.click();
    await waitForView();
    const post = http.expectOne(request => request.method === 'POST');
    expect(post.request.body).toEqual({
      email: 'new.staff@mail.com',
      role: StaffRole.Receptionist,
      hotelIds: ['h-1'],
    });
    post.flush(buildMember({ id: 'r-9' }), { status: 201, statusText: 'Created' });
    await waitForView();
    http.expectOne(request => isList(request) && request.method === 'GET').flush(buildPage([SELF]));
  });

  it('F-36 AC-2: a failure no field explains is said in a toast and the dialog stays @BKG-STAFF-001', async () => {
    await open();
    findButton(element, 'Додати')?.click();
    await waitForView();
    http
      .expectOne(request => request.url === StaffEndpoint.Hotels)
      .flush({ items: [], total: 0, page: 0, size: 100 });
    await waitForView();
    const dialog = readDialog()!;
    await type(
      dialog.querySelector<HTMLInputElement>('input[type="email"]')!,
      'new.staff@mail.com'
    );
    await chooseOption(dialog.querySelector('ht-select-field')!, 'Адміністратор');
    findButton(dialog, 'Додати')?.click();
    await waitForView();

    http
      .expectOne(request => request.method === 'POST')
      .flush({ title: 'x', status: 500 }, { status: 500, statusText: 'Server' });
    await waitForView();

    expect(toast.errors[0]?.summary).toBe('Співробітника не додано');
    expect(readDialog()).not.toBeNull();
  });

  it('F-36 AC-2: an e-mail that has an account shows the reason at the e-mail and keeps the values @BKG-STAFF-001', async () => {
    await open();
    const dialog = await openDialog();
    await type(dialog.querySelector<HTMLInputElement>('input[type="email"]')!, 'maria@mail.com');
    await chooseOption(dialog.querySelector('ht-select-field')!, 'Адміністратор');
    findButton(dialog, 'Додати')?.click();
    await waitForView();

    http
      .expectOne(request => request.method === 'POST')
      .flush(
        { title: 'x', status: 409, errors: [{ field: 'email', message: 'exists' }] },
        { status: 409, statusText: 'Conflict' }
      );
    await waitForView();

    expect(dialog.textContent).toContain('Для цієї адреси вже є акаунт');
    expect(dialog.querySelector<HTMLInputElement>('input[type="email"]')?.value).toBe(
      'maria@mail.com'
    );
  });

  const chooseRow = async (index: number): Promise<void> => {
    element.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]')[index]?.click();
    await waitForView();
  };

  it('F-36 AC-3: a chosen account shows the bar; block asks first, «Скасувати» sends nothing, confirming blocks and reads again @BKG-STAFF-001', async () => {
    await open();
    await chooseRow(1);
    expect(element.querySelector('[role="status"][class*="text-body"]')?.textContent).toContain(
      'Вибрано 1 з 2'
    );

    findButton(element, 'Заблокувати')?.click();
    await waitForView();
    expect(readDialog()?.textContent).toContain('Заблокувати акаунти?');
    findButton(readDialog()!, 'Скасувати')?.click();
    await waitForView();
    http.expectNone(request => request.method === 'POST');

    findButton(element, 'Заблокувати')?.click();
    await waitForView();
    findButton(readDialog()!, 'Заблокувати')?.click();
    await waitForView();
    const post = http.expectOne(request => request.url === StaffEndpoint.Block);
    expect(post.request.body).toEqual({ ids: ['r-1'] });
    post.flush({ items: [buildMember({ status: StaffStatus.Blocked })] });
    await waitForView();

    expect(toast.successes[0]?.summary).toBe('Акаунти заблоковано');
    http.expectOne(isList).flush(buildPage([SELF, buildMember({ status: StaffStatus.Blocked })]));
    await waitForView();
    expect(element.textContent).toContain('Заблокований');
    expect(element.textContent).not.toContain('Вибрано');
  });

  it('F-36 AC-3: unblock applies to blocked accounts only and archive asks in the danger look @BKG-STAFF-001', async () => {
    await open([SELF, buildMember({ status: StaffStatus.Blocked })]);
    await chooseRow(1);
    expect(findButton(element, 'Розблокувати')?.disabled).toBe(false);
    expect(findButton(element, 'Заблокувати')?.disabled).toBe(true);

    findButton(element, 'Архівувати')?.click();
    await waitForView();
    expect(readDialog()?.textContent).toContain('Цю дію не можна відмінити');
    findButton(readDialog()!, 'Архівувати')?.click();
    await waitForView();
    expect(http.expectOne(request => request.url === StaffEndpoint.Archive).request.body).toEqual({
      ids: ['r-1'],
    });
  });

  it('F-36 AC-4: a refusal on oneself says so in words and changes nothing @BKG-STAFF-001', async () => {
    await open();
    await chooseRow(0);
    findButton(element, 'Архівувати')?.click();
    await waitForView();
    findButton(readDialog()!, 'Архівувати')?.click();
    await waitForView();

    http
      .expectOne(request => request.url === StaffEndpoint.Archive)
      .flush(
        { title: 'x', status: 409, rule: 'BKG-STAFF-001' },
        { status: 409, statusText: 'Conflict' }
      );
    await waitForView();

    expect(toast.errors[0]?.summary).toBe(STAFF_REFUSAL_TEXT.selfTitle);
    expect(toast.successes).toHaveLength(0);
    expect(readDialog()).toBeNull();
    expect(element.textContent).toContain('Вибрано 1 з 2');
  });

  it('F-36 AC-4: a refusal of the last active admin says so in words @BKG-STAFF-001', async () => {
    await open();
    await chooseRow(1);
    findButton(element, 'Заблокувати')?.click();
    await waitForView();
    findButton(readDialog()!, 'Заблокувати')?.click();
    await waitForView();

    http
      .expectOne(request => request.url === StaffEndpoint.Block)
      .flush(
        { title: 'x', status: 409, rule: 'BKG-STAFF-001' },
        { status: 409, statusText: 'Conflict' }
      );
    await waitForView();

    expect(toast.errors[0]?.summary).toBe(STAFF_REFUSAL_TEXT.lastAdminTitle);
  });
});

describe("The route of the admin's staff", () => {
  const findStaffRoute = (): Routes[number] => {
    const shell = routes.find(route => route.path === AppRoute.Home && route.children);
    return shell!.children!.find(route => route.path === AppRoute.AdminStaff)!;
  };

  /** The real route's guard, with an empty page for each area a guard may lead to. */
  async function openAs(role: Role): Promise<string> {
    const staffRoute = findStaffRoute();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: AppRoute.AdminStaff, canActivate: staffRoute.canActivate, children: [] },
          { path: AppRoute.Profile, children: [] },
          { path: AppRoute.Reception, children: [] },
        ]),
      ],
    });
    clearStoredSession();
    TestBed.inject(SessionService).start(buildSession({}, role));
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/admin/staff');
    return router.url;
  }

  it('F-36 AC-5: leads a customer to their profile @BKG-AUTH-001', async () => {
    expect(await openAs(Role.Customer)).toBe('/profile');
  });

  it('F-36 AC-5: leads a receptionist to the front desk @BKG-AUTH-001', async () => {
    expect(await openAs(Role.Receptionist)).toBe('/reception');
  });

  it('F-36 AC-5: lets an admin in and loads the page lazily @BKG-AUTH-001', async () => {
    expect(await openAs(Role.Admin)).toBe('/admin/staff');
    const loaded = await (findStaffRoute().loadComponent as () => Promise<unknown>)();
    expect(loaded).toBe(AdminStaffPage);
  });
});
