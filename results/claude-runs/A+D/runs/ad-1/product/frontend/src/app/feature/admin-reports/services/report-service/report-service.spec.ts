import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ReportQuery } from '../../models/report-query.model';
import { ReportType } from '../../models/report-type.enum';
import { ReportService } from './report-service';

describe('ReportService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-11 AC-1: asks nothing until built, then the report of its type for the period @BKG-RPT-001', async () => {
    const query = signal<ReportQuery | undefined>(undefined);
    TestBed.runInInjectionContext(() => TestBed.inject(ReportService).readReport(query));
    TestBed.tick();
    http.expectNone(() => true);
    query.set({ type: ReportType.Hotels, from: '2026-11-01', to: '2026-11-30', hotelId: '' });
    TestBed.tick();
    const hotels = http.expectOne(req => req.url === '/admin/reports/hotels');
    expect(hotels.request.params.has('hotelId')).toBe(false);
    hotels.flush({ rows: [], empty: true });
    query.set({ type: ReportType.Staff, from: '2026-11-01', to: '2026-11-30', hotelId: 'h-1' });
    TestBed.tick();
    const staff = http.expectOne(req => req.url === '/admin/reports/staff');
    expect(staff.request.params.get('hotelId')).toBe('h-1');
    staff.flush({ rows: [], empty: true });
    await TestBed.inject(ApplicationRef).whenStable();
  });
});
