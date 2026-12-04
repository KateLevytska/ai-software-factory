import { TaskState } from '@contracts';
import { Component, computed, input, output } from '@angular/core';
import type { Task, TaskPriority } from '@contracts';
import type { BlockedAdvice } from '@shared/utils/build-blocked-advice.util';
import type { TaskStanding } from '@shared/models/task-standing.model';
import { PriorityPicker } from '@shared/ui/priority-picker/priority-picker';
import { TaskStateBadge } from '@shared/ui/task-state-badge/task-state-badge';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import type { TaskLinkViewModel, TaskTimeViewModel } from '../../models/task-details.model';
import { MaybeLink } from '@shared/ui/maybe-link/maybe-link';

/**
 * Head of the task page: what the task is for, where it stands and why (blocked
 * by another task, queued, why the last attempt went back, what to do when it is
 * blocked), its pull request and its time.
 */
import { DocLink } from '@shared/ui/doc-link/doc-link';
@Component({
  selector: 'fc-task-summary',
  imports: [DocLink, MaybeLink, PriorityPicker, TaskStateBadge],
  templateUrl: './task-summary.html',
})
export class TaskSummary {
  readonly task = input.required<Task>();
  readonly standing = input<TaskStanding | null>(null);
  readonly time = input<TaskTimeViewModel | null>(null);
  readonly lastReason = input<string | null>(null);
  readonly blocked = input<BlockedAdvice | null>(null);
  readonly pullRequest = input<TaskLinkViewModel | null>(null);
  readonly prioritized = output<TaskPriority>();

  protected readonly text = TASK_DETAILS_TEXT;
  /** A finished task keeps its priority; it no longer orders a queue. */
  protected readonly prioritizable = computed(() => this.task().state !== TaskState.Done);
}
