import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import type { ReportTableRow } from '@shared/models/report-table-row.model';
import { ReportsEndpoint } from '../../models/reports-endpoint.enum';
import { ReportKind } from '@shared/models/report-kind.enum';
import { ReportsService } from './reports-service';

const listTexts = (row: ReportTableRow | undefined): string[] =>
  row?.cells.map(cell => cell.text) ?? [];

describe('ReportsService', () => {
  let service: ReportsService;
  let http: HttpTestingController;
  const currency = PRODUCT_CONFIG.identity.currency;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    service = TestBed.inject(ReportsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-37 AC-1: asks the staff report of the period for one hotel and maps a receptionist to a row', () => {
    let row: ReportTableRow | undefined;
    service
      .build({ type: ReportKind.Staff, hotelId: 'h-1', from: '2026-11-01', to: '2026-11-30' })
      .subscribe(view => {
        row = view.rows[0];
      });

    const request = http.expectOne(
      candidate =>
        candidate.url === ReportsEndpoint.Staff && candidate.params.get('hotelId') === 'h-1'
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('from')).toBe('2026-11-01');
    expect(request.request.params.get('to')).toBe('2026-11-30');
    request.flush({
      empty: false,
      items: [
        {
          receptionistId: 'r-1',
          firstName: null,
          lastName: null,
          email: 'maria@mail.com',
          confirmed: 12,
          rejected: 3,
          callsRequested: 2,
          created: 5,
        },
      ],
    });

    expect(row?.name).toBe('maria@mail.com');
    expect(listTexts(row)).toEqual(['12', '3', '2', '5']);
  });

  it('F-37 AC-1: asks the hotels report without a hotel for all, and shows revenue by the formatter and no rating as a dash @BKG-REV-001', () => {
    let row: ReportTableRow | undefined;
    service
      .build({ type: ReportKind.Hotels, hotelId: null, from: '2026-11-01', to: '2026-11-30' })
      .subscribe(view => {
        row = view.rows[0];
      });

    const request = http.expectOne(candidate => candidate.url === ReportsEndpoint.Hotels);
    expect(request.request.params.has('hotelId')).toBe(false);
    request.flush({
      empty: false,
      items: [
        {
          hotelId: 'h-1',
          name: 'City Garden',
          bookingsCreated: 4,
          nights: 9,
          revenue: { amount: 15750, currency },
          meanRating: null,
        },
      ],
    });

    expect(listTexts(row).slice(0, 2)).toEqual(['4', '9']);
    expect(listTexts(row)[2]).toContain('15');
    expect(listTexts(row)[3]).toBe('—');
    expect(row?.cells[3]?.muted).toBe(true);
  });

  it('F-37 AC-1: reads every page of hotels, so a hotel past the first hundred can be chosen @BKG-RPT-001', async () => {
    const resource = TestBed.runInInjectionContext(() => service.createHotelOptionsResource());
    TestBed.tick();
    const buildHotel = (id: string) => ({
      id,
      name: `Hotel ${id}`,
      city: 'Lviv',
      country: 'UA',
      stars: 4,
      roomsCount: 3,
    });
    http
      .expectOne(candidate => candidate.url === ReportsEndpoint.HotelOptions)
      .flush({ items: [buildHotel('a')], total: 2, page: 0, size: 1 });
    await Promise.resolve();
    const second = http.expectOne(
      candidate =>
        candidate.url === ReportsEndpoint.HotelOptions && candidate.params.get('page') === '1'
    );
    second.flush({ items: [buildHotel('b')], total: 2, page: 1, size: 1 });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(resource.value()?.map(option => option.value)).toEqual(['a', 'b']);
  });

  it('F-37 AC-1: lists the hotels by name as choices', async () => {
    const resource = TestBed.runInInjectionContext(() => service.createHotelOptionsResource());
    TestBed.tick();
    const request = http.expectOne(candidate => candidate.url === ReportsEndpoint.HotelOptions);
    expect(request.request.params.get('size')).toBe('100');
    request.flush({
      items: [
        { id: 'h-1', name: 'Forest Lodge', city: 'Lviv', country: 'UA', stars: 4, roomsCount: 3 },
      ],
      total: 1,
      page: 0,
      size: 100,
    });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(resource.value()).toEqual([{ value: 'h-1', label: 'Forest Lodge' }]);
  });
});
