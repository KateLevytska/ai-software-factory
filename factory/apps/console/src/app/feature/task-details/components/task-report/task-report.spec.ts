import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportSource, ReportStatus, type ReportItem } from '@contracts';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import { TaskReport } from './task-report';
import { provideRouter } from '@angular/router';

const FINDING: ReportItem = {
  id: 'review|FE-STRUCT-08|frontend/src/app/feature/rooms/rooms-page.ts',
  source: ReportSource.Review,
  runId: 'R-F-02-1-review',
  severity: 'major',
  rule: 'FE-STRUCT-08',
  file: 'frontend/src/app/feature/rooms/rooms-page.ts',
  line: null,
  acId: null,
  text: 'Import shared code through @shared/*.',
  skipped: false,
  status: ReportStatus.Open,
};

describe('TaskReport', () => {
  let fixture: ComponentFixture<TaskReport>;
  const skipped: string[] = [];

  beforeEach(async () => {
    skipped.length = 0;
    await TestBed.configureTestingModule({
      imports: [TaskReport],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(TaskReport);
    fixture.componentInstance.skipped.subscribe(id => skipped.push(id));
  });

  const listButtons = () => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
  ];

  it('shows each finding and skips it by its id', async () => {
    fixture.componentRef.setInput('items', [FINDING]);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('FE-STRUCT-08');
    expect(element.textContent).toContain(FINDING.text);
    listButtons()
      .find(button => button.textContent?.trim() === TASK_DETAILS_TEXT.report.skip)
      ?.click();
    expect(skipped).toEqual([FINDING.id]);
  });

  it('moves fixed and skipped findings out of the open ones into a folded history (24.11)', async () => {
    fixture.componentRef.setInput('items', [
      { ...FINDING, status: ReportStatus.Fixed },
      { ...FINDING, id: 'qa|B-02 AC-1', status: ReportStatus.Skipped, skipped: true },
    ]);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(listButtons()).toEqual([]);
    expect(element.querySelector('[data-open-findings]')?.textContent).toContain(
      TASK_DETAILS_TEXT.report.nothingOpen
    );
    expect(element.querySelector('[data-history="fixed"] summary')?.textContent).toContain(
      `${TASK_DETAILS_TEXT.report.history[ReportStatus.Fixed]} (1)`
    );
    expect(element.querySelector('[data-history="skipped"]')).not.toBeNull();
  });
});
