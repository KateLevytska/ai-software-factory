import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import type { UrlTree } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { buildRouteUrl } from '@core/routing/build-route-url.util';
import { AppRoute } from '@core/routing/app-route.enum';
import { Role } from '@shared/api/generated/api-models';
import { formatPrice } from '@shared/utils/format-price.util';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { DATE_RANGE_TEXT } from '@shared/ui/date-range-field/date-range-field.constants';
import { SelectField } from '@shared/ui/select-field/select-field';
import { REPORT_CARD_TEXT } from '@shared/ui/report-card/report-card.constants';
import { routes } from '../../app.routes';
import { AdminReportsPage } from './admin-reports-page';
import { ADMIN_REPORTS_TEXT } from './models/admin-reports.constants';
import { ReportsEndpoint } from './models/reports-endpoint.enum';
import { CsvDownloadService } from './services/csv-download-service/csv-download-service';

const PERIOD = { checkIn: '2026-11-01', checkOut: '2026-11-30' };
const STAFF = {
  empty: false,
  items: [
    {
      receptionistId: 'r-1',
      firstName: 'Марія',
      lastName: 'Коваль',
      email: 'maria@mail.com',
      confirmed: 12,
      rejected: 3,
      callsRequested: 2,
      created: 5,
    },
  ],
};
const HOTELS = {
  empty: false,
  items: [
    {
      hotelId: 'h-1',
      name: '=Forest Lodge',
      bookingsCreated: 18,
      nights: 46,
      revenue: { amount: 101200, currency: PRODUCT_CONFIG.identity.currency },
      meanRating: 4.6,
    },
  ],
};

describe('AdminReportsPage', () => {
  let http: HttpTestingController;
  let element: HTMLElement;
  let harness: RouterTestingHarness;
  const saved: { name: string; csv: string }[] = [];

  beforeEach(async () => {
    clearStoredSession();
    saved.length = 0;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '', component: AdminReportsPage }], withComponentInputBinding()),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        {
          provide: CsvDownloadService,
          useValue: { save: (name: string, csv: string) => saved.push({ name, csv }) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/', AdminReportsPage);
    element = harness.routeNativeElement as HTMLElement;
    http
      .match(request => request.url === ReportsEndpoint.HotelOptions)
      .forEach(request =>
        request.flush({
          items: [
            {
              id: 'h-1',
              name: 'Forest Lodge',
              city: 'Lviv',
              country: 'UA',
              stars: 4,
              roomsCount: 3,
            },
          ],
          total: 1,
          page: 0,
          size: 100,
        })
      );
    await waitUntilSettled();
  });

  afterEach(() => http.verify());

  async function waitUntilSettled(): Promise<void> {
    TestBed.tick();
    await harness.fixture.whenStable();
    TestBed.tick();
  }

  const findButton = (word: string): HTMLButtonElement | undefined =>
    Array.from(element.querySelectorAll('button')).find(candidate =>
      candidate.textContent?.includes(word)
    );

  function choosePeriod(period: { checkIn: string; checkOut: string } | null): void {
    harness.fixture.debugElement
      .query(By.directive(DateRangeField))
      .componentInstance.value.set(period);
  }

  function chooseType(type: string): void {
    harness.fixture.debugElement
      .queryAll(By.directive(SelectField))[0]
      ?.componentInstance.value.set(type);
  }

  async function build(): Promise<void> {
    await waitUntilSettled();
    findButton(ADMIN_REPORTS_TEXT.build)?.click();
    await waitUntilSettled();
  }

  const isStaff = (request: { url: string }): boolean => request.url === ReportsEndpoint.Staff;
  const isHotels = (request: { url: string }): boolean => request.url === ReportsEndpoint.Hotels;

  it('F-37 AC-1: before the first report it says so, offers the hotels and keeps «Побудувати» off', () => {
    expect(element.querySelector('h1')?.textContent).toContain(ADMIN_REPORTS_TEXT.title);
    expect(element.textContent).toContain(ADMIN_REPORTS_TEXT.beforeTitle);
    expect(findButton(ADMIN_REPORTS_TEXT.build)?.disabled).toBe(true);
    const hotels = harness.fixture.debugElement.queryAll(By.directive(SelectField))[1];
    expect(
      hotels?.componentInstance.options().map((option: { label: string }) => option.label)
    ).toEqual([ADMIN_REPORTS_TEXT.allHotels, 'Forest Lodge']);
  });

  it('F-37 AC-1: the period field says «Період звіту» while empty and is named «Період», not the stay’s words', () => {
    const input = element.querySelector<HTMLInputElement>('ht-date-range-field input');

    expect(input?.placeholder).toBe(ADMIN_REPORTS_TEXT.periodPlaceholder);
    expect(input?.placeholder).not.toBe(DATE_RANGE_TEXT.placeholder);
    expect(input?.getAttribute('aria-label')).toBe(ADMIN_REPORTS_TEXT.period);
  });

  it('F-37 AC-1: the open period calendar lies in the form card that rises over the report after it', async () => {
    choosePeriod(PERIOD);
    await build();
    http.expectOne(isStaff).flush(STAFF);
    await waitUntilSettled();

    element.querySelector<HTMLInputElement>('ht-date-range-field input')?.click();
    await waitUntilSettled();

    const form = element.querySelector('form');
    const reportCard = element.querySelector('ht-report-card section');
    expect(form?.classList.contains('panel-host')).toBe(true);
    expect(form?.querySelector('[data-panel-open] [role="dialog"]')).not.toBeNull();
    expect(form?.contains(reportCard)).toBe(false);
    expect(reportCard && form?.compareDocumentPosition(reportCard)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  it('F-37 AC-1: builds the staff report of the period for all hotels and shows its rows @BKG-RPT-001', async () => {
    choosePeriod(PERIOD);
    await build();

    const [request] = http.match(isStaff);
    expect(request?.request.params.get('from')).toBe(PERIOD.checkIn);
    expect(request?.request.params.get('to')).toBe(PERIOD.checkOut);
    expect(request?.request.params.has('hotelId')).toBe(false);
    request?.flush(STAFF);
    await waitUntilSettled();

    expect(element.querySelector('h2')?.textContent).toContain('Звіт про співробітників');
    expect(element.textContent).toContain('01.11.2026 – 30.11.2026');
    expect(element.querySelector('tbody th')?.textContent?.trim()).toBe('Марія Коваль');
    expect(
      Array.from(element.querySelectorAll('tbody td')).map(cell => cell.textContent?.trim())
    ).toEqual(['12', '3', '2', '5']);
  });

  it('F-37 AC-1: the hotels report shows revenue by the shared formatter and the mean rating with one decimal @BKG-REV-001', async () => {
    choosePeriod(PERIOD);
    chooseType('hotels');
    await build();

    http.expectOne(isHotels).flush(HOTELS);
    await waitUntilSettled();

    const cells = Array.from(element.querySelectorAll('tbody td')).map(cell =>
      cell.textContent?.trim()
    );
    expect(cells[2]).toBe(
      formatPrice(101200, PRODUCT_CONFIG.identity.currency, PRODUCT_CONFIG.identity.locale)
    );
    expect(cells[3]).toBe('4,6');
  });

  it("F-37 AC-2: «Завантажити» saves the table's columns and rows, a value starting with = as text @BKG-RPT-001", async () => {
    choosePeriod(PERIOD);
    chooseType('hotels');
    await build();
    http.expectOne(isHotels).flush(HOTELS);
    await waitUntilSettled();

    findButton(ADMIN_REPORTS_TEXT.download)?.click();

    expect(saved).toHaveLength(1);
    expect(saved[0]?.name).toBe('hotels-2026-11-01-2026-11-30.csv');
    const lines = (saved[0]?.csv ?? '').replace('﻿', '').trimEnd().split('\r\n');
    expect(lines[0]).toBe('Готель,Бронювання,Ночі,Виторг,Середня оцінка');
    expect(lines[1]?.startsWith("'=Forest Lodge,18,46,")).toBe(true);
    expect(lines[1]?.endsWith(',4,6') || lines[1]?.endsWith('"4,6"')).toBe(true);
  });

  it('F-37 AC-3: an empty report says there is no data instead of the table and disables the download @BKG-RPT-001', async () => {
    choosePeriod(PERIOD);
    await build();
    http.expectOne(isStaff).flush({
      empty: true,
      items: [{ ...STAFF.items[0], confirmed: 0, rejected: 0, callsRequested: 0, created: 0 }],
    });
    await waitUntilSettled();

    expect(element.querySelector('[role="status"] h3')?.textContent).toContain(
      REPORT_CARD_TEXT.noData
    );
    expect(element.querySelector('table')).toBeNull();
    expect(findButton(ADMIN_REPORTS_TEXT.download)?.disabled).toBe(true);
    findButton(ADMIN_REPORTS_TEXT.download)?.click();
    expect(saved).toHaveLength(0);
  });

  it('F-37 AC-4: submitting without a period shows its error and sends nothing', async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await waitUntilSettled();

    expect(element.querySelector('ht-date-range-field')?.textContent).toContain(
      ADMIN_REPORTS_TEXT.periodRequired
    );
    expect(http.match(isStaff)).toHaveLength(0);
  });

  it('F-37 AC-4: a period that ends after today shows its error and sends nothing', async () => {
    const tomorrow = new Date(Date.now() + 2 * 86_400_000);
    choosePeriod({ checkIn: PERIOD.checkIn, checkOut: toIsoDate(tomorrow) });
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await waitUntilSettled();

    expect(element.querySelector('ht-date-range-field')?.textContent).toContain(
      ADMIN_REPORTS_TEXT.periodFuture
    );
    expect(http.match(isStaff)).toHaveLength(0);
  });

  it('F-37 AC-4: a 422 for the period is shown at the period in words, and goes when the period changes @BKG-INV-004', async () => {
    choosePeriod(PERIOD);
    await build();
    http.expectOne(isStaff).flush(
      {
        type: 'about:blank',
        title: 'x',
        status: 422,
        detail: 'to must be ...',
        errors: [{ field: 'to', message: 'must be <= today' }],
      },
      { status: 422, statusText: 'Unprocessable' }
    );
    await waitUntilSettled();

    const field = element.querySelector('ht-date-range-field');
    expect(field?.textContent).toContain(ADMIN_REPORTS_TEXT.periodFuture);
    expect(field?.textContent).not.toContain('must be');
    expect(element.textContent).not.toContain(ADMIN_REPORTS_TEXT.errorTitle);

    choosePeriod({ checkIn: PERIOD.checkIn, checkOut: '2026-11-29' });
    await waitUntilSettled();
    expect(element.querySelector('ht-date-range-field')?.textContent).not.toContain(
      ADMIN_REPORTS_TEXT.periodFuture
    );
  });

  it('F-37 AC-1: a failed request shows its message and «Повторити» asks the same report again', async () => {
    choosePeriod(PERIOD);
    await build();
    http.expectOne(isStaff).flush(null, { status: 500, statusText: 'Server Error' });
    await waitUntilSettled();

    expect(element.textContent).toContain(ADMIN_REPORTS_TEXT.errorTitle);
    findButton(ADMIN_REPORTS_TEXT.retry)?.click();
    await waitUntilSettled();

    const again = http.expectOne(isStaff);
    expect(again.request.params.get('from')).toBe(PERIOD.checkIn);
    again.flush(STAFF);
    await waitUntilSettled();
    expect(element.querySelector('table')).not.toBeNull();
  });

  it('F-37 AC-1: a hotel that is gone says so in words', async () => {
    choosePeriod(PERIOD);
    await build();
    http.expectOne(isStaff).flush(null, { status: 404, statusText: 'Not Found' });
    await waitUntilSettled();

    expect(element.textContent).toContain(ADMIN_REPORTS_TEXT.hotelGone);
  });

  it('F-37 AC-5: a customer and a receptionist are led to their own area, an admin gets in @BKG-AUTH-001', () => {
    const route = routes
      .flatMap(candidate => candidate.children ?? [])
      .find(candidate => candidate.path === AppRoute.AdminReports);
    const session = TestBed.inject(SessionService);
    const router = TestBed.inject(Router);
    const guard = route?.canActivate?.[0] as (route: unknown, state: unknown) => boolean | UrlTree;
    const run = (role: Role) => {
      session.start(buildSession({}, role));
      return TestBed.runInInjectionContext(() =>
        guard({}, { url: buildRouteUrl(AppRoute.AdminReports) })
      );
    };

    expect(router.serializeUrl(run(Role.Customer) as UrlTree)).toBe('/profile');
    expect(router.serializeUrl(run(Role.Receptionist) as UrlTree)).toBe('/reception');
    expect(run(Role.Admin)).toBe(true);
  });
});
