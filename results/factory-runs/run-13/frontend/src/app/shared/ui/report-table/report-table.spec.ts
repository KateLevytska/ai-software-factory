import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportKind } from '@shared/models/report-kind.enum';
import { ReportTable } from './report-table';
import { REPORT_TABLE_TEXT } from './report-table.constants';

describe('ReportTable', () => {
  let fixture: ComponentFixture<ReportTable>;
  const rows = [
    {
      key: 'a',
      name: 'Forest Lodge',
      cells: [
        { text: '18', muted: false },
        { text: '—', muted: true },
      ],
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ReportTable] }).compileComponents();
    fixture = TestBed.createComponent(ReportTable);
    fixture.componentRef.setInput('rows', rows);
  });

  it('F-37 AC-1: draws the staff columns and a row header with its values to the right', async () => {
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const headers = Array.from(element.querySelectorAll('thead th')).map(th =>
      th.textContent?.trim()
    );
    expect(headers).toEqual([...REPORT_TABLE_TEXT[ReportKind.Staff].columns]);
    expect(element.querySelector('tbody th[scope="row"]')?.textContent?.trim()).toBe(
      'Forest Lodge'
    );
    expect(element.querySelector('tbody td')?.classList.contains('text-right')).toBe(true);
  });

  it('F-37 AC-1: the hotels variant has the hotels columns and its own caption', async () => {
    fixture.componentRef.setInput('variant', ReportKind.Hotels);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('caption')?.textContent?.trim()).toBe(
      REPORT_TABLE_TEXT[ReportKind.Hotels].caption
    );
    expect(element.querySelectorAll('thead th')).toHaveLength(5);
  });

  it('F-37 AC-1: a value that says there is none is drawn quieter', async () => {
    await fixture.whenStable();
    const cells = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody td');
    expect(cells[0]?.classList.contains('text-text')).toBe(true);
    expect(cells[1]?.classList.contains('text-text-secondary')).toBe(true);
  });
});
