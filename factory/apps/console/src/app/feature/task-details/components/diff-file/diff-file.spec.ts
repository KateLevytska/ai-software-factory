import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  DiffFileStatus,
  DiffLineKind,
  DiffOwner,
  ReportSource,
  ReportStatus,
  type CodeComment,
  type DiffFile,
  type ReportItem,
} from '@contracts';
import { DiffFileView } from './diff-file';
import { provideRouter } from '@angular/router';

const FILE: DiffFile = {
  path: 'backend/src/app.ts',
  status: DiffFileStatus.Modified,
  owner: DiffOwner.Executor,
  additions: 1,
  deletions: 0,
  binary: false,
  truncated: false,
  hunks: [
    {
      header: '@@ -1,1 +1,2 @@',
      lines: [
        { kind: DiffLineKind.Context, oldLine: 1, newLine: 1, text: 'import x;' },
        { kind: DiffLineKind.Added, oldLine: null, newLine: 2, text: 'export const port = 3000;' },
      ],
    },
  ],
};

const FINDING: ReportItem = {
  id: 'review|BE-CQ-05|backend/src/app.ts',
  source: ReportSource.Review,
  runId: 'R-B-01-1-review',
  severity: 'major',
  rule: 'BE-CQ-05',
  file: FILE.path,
  line: 2,
  acId: null,
  text: 'read the port from the config',
  skipped: false,
  status: ReportStatus.Open,
};

describe('DiffFileView', () => {
  let fixture: ComponentFixture<DiffFileView>;
  const remarks: CodeComment[] = [];
  const skipped: string[] = [];

  beforeEach(async () => {
    remarks.length = 0;
    skipped.length = 0;
    await TestBed.configureTestingModule({
      imports: [DiffFileView],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(DiffFileView);
    fixture.componentRef.setInput('file', FILE);
    fixture.componentRef.setInput('findings', [FINDING]);
    fixture.componentInstance.commented.subscribe(remark => remarks.push(remark));
    fixture.componentInstance.skipped.subscribe(id => skipped.push(id));
    await fixture.whenStable();
  });

  it('opens with an open finding under its line, skippable there', () => {
    const element = fixture.nativeElement as HTMLElement;
    const pinned = element.querySelector(`[data-pinned="${FINDING.id}"]`);
    expect(pinned?.previousElementSibling?.getAttribute('data-line')).toBe('2');
    (pinned?.querySelector('button') as HTMLButtonElement).click();
    expect(skipped).toEqual([FINDING.id]);
  });

  it('writes a remark on a line of the changed file', async () => {
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('[data-line="1"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    const field = element.querySelector('[data-writing] textarea') as HTMLTextAreaElement;
    field.value = 'keep the import sorted';
    field.dispatchEvent(new Event('input'));
    const add = [...element.querySelectorAll<HTMLButtonElement>('[data-writing] button')].find(
      button => button.textContent?.trim() === 'Add remark'
    );
    add?.click();
    expect(remarks).toEqual([{ file: FILE.path, line: 1, text: 'keep the import sorted' }]);
  });
});
