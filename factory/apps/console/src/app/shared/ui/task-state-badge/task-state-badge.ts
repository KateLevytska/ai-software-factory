import { Component, computed, input } from '@angular/core';
import type { TaskState } from '@contracts';
import { TASK_STATE_PRESENTATION } from '@shared/models/task-state.constants';
import { TONE_BACKGROUND } from '@shared/models/tone.constants';

/** Task lifecycle state as a labelled, toned badge. */
@Component({
  selector: 'fc-task-state-badge',
  templateUrl: './task-state-badge.html',
})
export class TaskStateBadge {
  readonly state = input.required<TaskState>();

  protected readonly presentation = computed(() => TASK_STATE_PRESENTATION[this.state()]);
  protected readonly background = computed(() => TONE_BACKGROUND[this.presentation().tone]);
}
