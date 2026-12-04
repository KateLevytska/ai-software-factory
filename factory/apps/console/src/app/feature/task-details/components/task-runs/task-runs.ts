import { Component, computed, input, linkedSignal } from '@angular/core';
import type { FactoryEvent } from '@contracts';
import { RunInspector } from '../run-inspector/run-inspector';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import type { TaskRunOption } from '../../models/task-details.model';

/** The task's runs as tabs; the chosen one with its context and steps (the newest by default). */
@Component({
  selector: 'fc-task-runs',
  imports: [RunInspector],
  templateUrl: './task-runs.html',
  host: { class: 'flex flex-col gap-3' },
})
export class TaskRuns {
  readonly runs = input.required<readonly TaskRunOption[]>();
  /** Every event of the task; the chosen run's are shown. */
  readonly events = input.required<readonly FactoryEvent[]>();
  readonly now = input(Date.now());

  protected readonly text = TASK_DETAILS_TEXT;
  /** The newest run is selected until the person picks another one. */
  protected readonly selectedRunId = linkedSignal(() => this.runs().at(-1)?.run.id ?? null);
  protected readonly selectedRun = computed(
    () => this.runs().find(option => option.run.id === this.selectedRunId())?.run ?? null
  );
  protected readonly selectedEvents = computed(() =>
    this.events().filter(event => event.runId === this.selectedRunId())
  );
}
