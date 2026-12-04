import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { submitForm } from '../../testing/form-fixtures';
import { AdminReportsPage } from './admin-reports-page';
import { ADMIN_REPORTS_TEXT } from './models/admin-reports.constants';

const HOTEL_ROW = {
  hotelId: 'h-1',
  hotel: 'Опера',
  city: 'Львів',
  bookings: 3,
  nights: 7,
  revenue: '21000.00',
  currency: 'UAH',
  meanRating: 4.5,
};

describe('AdminReportsPage', () => {
  let fixture: ComponentFixture<AdminReportsPage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminReportsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminReportsPage);
    TestBed.tick();
    http.expectOne('/admin/hotels').flush({ items: [] });
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  /** "Build" pressed: the report's request, once the form's submit let it go. */
  async function waitForReport(): Promise<TestRequest> {
    submitForm(element);
    return vi.waitFor(() => {
      TestBed.tick();
      const [found] = http.match(req => req.url === '/admin/reports/hotels');
      if (!found) throw new Error('no report asked yet');
      return found;
    });
  }

  async function build(answer: object): Promise<void> {
    const request = await waitForReport();
    expect(request.request.params.get('to')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    request.flush(answer);
    await fixture.whenStable();
  }

  it('F-11 AC-1: builds nothing until asked, then shows the hotels’ results with Download @BKG-RPT-001', async () => {
    http.expectNone(req => req.url.startsWith('/admin/reports'));
    await build({ rows: [HOTEL_ROW], empty: false });
    expect(element.textContent).toContain('Опера');
    expect(element.textContent).toContain('4.5');
    const download = [...element.querySelectorAll('button')].find(
      button => button.textContent?.trim() === ADMIN_REPORTS_TEXT.download
    );
    expect(download?.disabled).toBe(false);
  });

  it('F-11 AC-4: an empty period says so and Download is off, even with rows of zeros @BKG-RPT-001', async () => {
    await build({
      rows: [{ ...HOTEL_ROW, bookings: 0, nights: 0, revenue: '0.00', meanRating: null }],
      empty: true,
    });
    expect(element.textContent).toContain(ADMIN_REPORTS_TEXT.noData);
    expect(element.querySelector('ht-data-table')).toBeNull();
    const download = [...element.querySelectorAll('button')].find(
      button => button.textContent?.trim() === ADMIN_REPORTS_TEXT.download
    );
    expect(download?.disabled).toBe(true);
  });

  it('F-11 AC-5: a period past today is explained @BKG-RPT-001', async () => {
    const request = await waitForReport();
    request.flush(
      { status: 422, rule: 'BKG-RPT-001' },
      { status: 422, statusText: 'Unprocessable Entity' }
    );
    await fixture.whenStable();
    expect(element.textContent).toContain(ADMIN_REPORTS_TEXT.failures.byRule?.['BKG-RPT-001']);
  });
});
