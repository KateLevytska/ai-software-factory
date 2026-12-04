import { Component, computed, input, output, signal } from '@angular/core';
import {
  DiffOwner,
  type CodeComment,
  type DiffFile,
  type ReportItem,
  type TaskDiff,
  type TaskDiffRound,
} from '@contracts';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import { DiffFileView } from '../diff-file/diff-file';

const countOwned = (files: readonly DiffFile[], owner: DiffOwner): number =>
  files.filter(file => file.owner === owner).length;

/** The last round that shows each file: its findings stand there. */
const findLastRounds = (rounds: readonly TaskDiffRound[]): Map<string, number> =>
  new Map(rounds.flatMap((round, index) => listPaths(round).map(path => [path, index] as const)));

const listPaths = (round: TaskDiffRound): string[] => round.files.map(file => file.path);

/**
 * The task's code like a merge request (24.11): each round of its change (a merge into main, or the
 * work not merged yet), the executor's code and QA's tests apart. Findings stand under their lines
 * in the last round that shows the file; the person writes remarks there for the one report.
 */
@Component({
  selector: 'fc-task-diff',
  imports: [DiffFileView],
  templateUrl: './task-diff.html',
  host: { class: 'flex flex-col gap-4' },
})
export class TaskDiffView {
  readonly diff = input<TaskDiff | undefined>(undefined);
  readonly loading = input(false);
  readonly findings = input<readonly ReportItem[]>([]);
  readonly remarks = input<readonly CodeComment[]>([]);
  readonly commented = output<CodeComment>();
  readonly removed = output<number>();
  readonly skipped = output<string>();

  protected readonly text = TASK_DETAILS_TEXT.diff;
  protected readonly owner = signal(DiffOwner.Executor);
  protected readonly owners = computed(() => {
    const files = (this.diff()?.rounds ?? []).flatMap(round => round.files);
    return Object.values(DiffOwner).map(owner => ({
      owner,
      label: `${this.text.owners[owner]} (${countOwned(files, owner)})`,
      selected: owner === this.owner(),
    }));
  });
  protected readonly rounds = computed(() => {
    const rounds = this.diff()?.rounds ?? [];
    const lastRound = findLastRounds(rounds);
    return rounds
      .map((round, index) => ({
        key: round.head,
        label: this.text.round(index + 1, round.runId, round.merge !== null),
        files: this.listShown(round.files, lastRound, index),
      }))
      .filter(round => round.files.length > 0);
  });
  /** The chosen owner's files of a round; findings go to the last round that shows a file. */
  private listShown(
    files: readonly DiffFile[],
    lastRound: ReadonlyMap<string, number>,
    index: number
  ) {
    return files
      .filter(file => file.owner === this.owner())
      .map(file => ({
        file,
        findings: lastRound.get(file.path) === index ? this.findings() : [],
      }));
  }

  protected readonly message = computed(() => {
    if (this.loading()) return this.text.loading;
    const diff = this.diff();
    if (diff && !diff.available) return diff.reason ?? this.text.none;
    return this.rounds().length ? '' : this.text.none;
  });
}
