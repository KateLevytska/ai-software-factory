import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { Button } from 'primeng/button';
import {
  DiffLineKind,
  ReportStatus,
  type CodeComment,
  type DiffFile,
  type ReportItem,
} from '@contracts';
import {
  buildDiffRows,
  DiffRowKind,
  isCommentable,
  type DiffRowViewModel,
} from '@shared/utils/build-diff-rows.util';
import { DocLink } from '@shared/ui/doc-link/doc-link';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';

/** How each kind of line looks in the diff. */
const LINE_LOOK: Readonly<Record<DiffLineKind, string>> = {
  [DiffLineKind.Added]: 'bg-success-soft',
  [DiffLineKind.Removed]: 'bg-error-soft',
  [DiffLineKind.Context]: '',
};

const listFindingIds = (row: { readonly findings: readonly ReportItem[] }): string[] =>
  row.findings.map(item => item.id);

/**
 * One file of a task's diff (24.11): its lines, the reviewers' findings under the lines they are
 * about, and the person's remarks — written on a line, sent with the one report.
 */
@Component({
  selector: 'fc-diff-file',
  imports: [Button, DocLink],
  templateUrl: './diff-file.html',
  host: { class: 'block rounded-md border border-border', '[attr.data-file]': 'file().path' },
})
export class DiffFileView {
  readonly file = input.required<DiffFile>();
  readonly findings = input<readonly ReportItem[]>([]);
  readonly remarks = input<readonly CodeComment[]>([]);
  readonly commented = output<CodeComment>();
  /** The index of the remark the person takes back. */
  readonly removed = output<number>();
  readonly skipped = output<string>();

  protected readonly text = TASK_DETAILS_TEXT.diff;
  protected readonly findingText = TASK_DETAILS_TEXT.report;
  protected readonly RowKind = DiffRowKind;
  protected readonly Open = ReportStatus.Open;
  private readonly ownFindings = computed(() =>
    this.findings().filter(item => item.file === this.file().path)
  );
  /** A file with an open finding or a remark opens by itself. */
  protected readonly open = linkedSignal(
    () =>
      this.ownFindings().some(item => item.status === ReportStatus.Open) ||
      this.remarks().some(remark => remark.file === this.file().path)
  );
  /** The line whose remark is being written. */
  protected readonly writingAt = signal<number | null>(null);
  protected readonly draft = signal('');
  protected readonly rows = computed(() =>
    this.open()
      ? buildDiffRows(this.file(), { findings: this.ownFindings(), remarks: this.remarks() }).map(
          row => this.describeRow(row)
        )
      : []
  );
  /** Findings about the whole file, or about a line its diff does not show. */
  protected readonly fileFindings = computed(() => {
    const shown = new Set(this.rows().flatMap(listFindingIds));
    return this.ownFindings().filter(item => !shown.has(item.id));
  });
  protected readonly summary = computed(() => {
    const file = this.file();
    return `${this.text.status[file.status]} · +${file.additions} −${file.deletions}`;
  });

  protected toggle(): void {
    this.open.update(open => !open);
  }

  protected write(line: number | null): void {
    this.writingAt.set(line);
    this.draft.set('');
  }

  protected add(): void {
    const line = this.writingAt();
    const text = this.draft().trim();
    if (line === null || !text) return;
    this.commented.emit({ file: this.file().path, line, text });
    this.write(null);
  }

  private describeRow(row: DiffRowViewModel) {
    return {
      ...row,
      look: row.lineKind ? LINE_LOOK[row.lineKind] : '',
      commentable: isCommentable(row),
      writing: row.newLine !== null && row.newLine === this.writingAt(),
    };
  }
}
