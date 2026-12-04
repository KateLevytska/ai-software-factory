import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportStatus, type BugReport } from '@contracts';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import { BugReports } from './bug-reports';
import { provideRouter } from '@angular/router';

const BUG: BugReport = {
  id: 'qa|B-12 AC-3: reject on a CONFIRMED booking is refused',
  runId: 'R-B-12-3-qa2',
  reportedIn: ['R-B-12-2-qa1', 'R-B-12-3-qa2'],
  status: ReportStatus.Open,
  title: 'Reject is not refused',
  test: 'B-12 AC-3: reject on a CONFIRMED booking is refused',
  steps: ['Confirm a booking', 'Reject it'],
  expected: '409',
  actual: '200',
  acId: 'AC-3',
  ruleId: 'BKG-LC-001',
};

describe('BugReports', () => {
  let fixture: ComponentFixture<BugReports>;
  const skipped: string[] = [];

  beforeEach(async () => {
    skipped.length = 0;
    await TestBed.configureTestingModule({
      imports: [BugReports],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(BugReports);
    fixture.componentInstance.skipped.subscribe(id => skipped.push(id));
  });

  it('shows every defect with its steps, the open ones first and skippable', async () => {
    fixture.componentRef.setInput('bugs', [
      { ...BUG, id: 'qa|old', status: ReportStatus.Fixed },
      BUG,
    ]);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const rows = [...element.querySelectorAll('[data-bug]')];
    expect(rows.map(row => row.getAttribute('data-status'))).toEqual(['open', 'fixed']);
    expect(rows[0]?.textContent).toContain('Confirm a booking');
    expect(rows[0]?.textContent).toContain('R-B-12-2-qa1, R-B-12-3-qa2');
    (rows[0]?.querySelector('button') as HTMLButtonElement).click();
    expect(skipped).toEqual([BUG.id]);
    expect(TASK_DETAILS_TEXT.bugs.status[ReportStatus.Fixed]).toBe('fixed');
  });
});
