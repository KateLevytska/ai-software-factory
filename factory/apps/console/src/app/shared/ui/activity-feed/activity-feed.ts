import { Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import type { FactoryEvent } from '@contracts';
import { GateOutcome, RunStatus, TaskState, ToolOutcome } from '@contracts';
import { describeEvent } from '@shared/utils/describe-event.util';
import { DEFAULT_EVENT_LIMIT } from '@shared/config/console.config';

/** States and outcomes an event is marked as a problem for: rework, a block, a failed check, run or tool call. */
const PROBLEM_STATES = new Set<string>([
  TaskState.Rework,
  TaskState.Blocked,
  GateOutcome.Fail,
  RunStatus.Failed,
  ToolOutcome.Error,
  ToolOutcome.Denied,
]);
const ATTENTION_STATES = new Set<string>([TaskState.Waiting]);

/** Newest-first list of factory events in plain words; problems and waiting are marked. */
@Component({
  selector: 'fc-activity-feed',
  imports: [DatePipe],
  templateUrl: './activity-feed.html',
})
export class ActivityFeed {
  readonly events = input.required<readonly FactoryEvent[]>();
  readonly limit = input(DEFAULT_EVENT_LIMIT);
  readonly emptyText = input('No events yet.');

  protected readonly lines = computed(() =>
    this.events()
      .slice(-this.limit())
      .reverse()
      .map(event => ({
        event,
        text: describeEvent(event),
        problem: PROBLEM_STATES.has(String(event.status ?? event.data['outcome'] ?? '')),
        attention: ATTENTION_STATES.has(String(event.status ?? '')),
      }))
  );
}
