import { Component, computed, input, output } from '@angular/core';
import type { TaskPriority } from '@contracts';
import {
  DEFAULT_PRIORITY,
  PRIORITY_TEXT,
  TASK_PRIORITY_OPTIONS,
  TASK_PRIORITY_PRESENTATION,
} from '@shared/models/task-priority.constants';
import { TONE_BACKGROUND } from '@shared/models/tone.constants';

/**
 * The priority of a task as a toned badge that is also a select: a person reorders
 * the queue of an agent where the task is shown (board card, task page).
 */
@Component({
  selector: 'fc-priority-picker',
  templateUrl: './priority-picker.html',
})
export class PriorityPicker {
  readonly taskId = input.required<string>();
  readonly priority = input<TaskPriority | undefined>(undefined);
  readonly changed = output<TaskPriority>();

  protected readonly text = PRIORITY_TEXT;
  protected readonly options = TASK_PRIORITY_OPTIONS;
  protected readonly current = computed(() => this.priority() ?? DEFAULT_PRIORITY);
  protected readonly background = computed(
    () => TONE_BACKGROUND[TASK_PRIORITY_PRESENTATION[this.current()].tone]
  );

  protected choose(value: string): void {
    const next = TASK_PRIORITY_OPTIONS.find(option => option.value === value)?.value;
    if (next && next !== this.current()) this.changed.emit(next);
  }
}
