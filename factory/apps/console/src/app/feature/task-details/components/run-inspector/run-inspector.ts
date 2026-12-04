import { Component, computed, inject, input } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import type { FactoryEvent, Run } from '@contracts';
import { formatDuration } from '@shared/utils/format-duration.util';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import { RunInspectorService } from '../../services/run-inspector-service/run-inspector-service';
import { RunStatus } from '@contracts';
import { QUIET_AFTER_MS } from '@shared/config/console.config';

/** One run: context by layer, skills, actions with their results, quality checks, tokens and cost. */
@Component({
  selector: 'fc-run-inspector',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './run-inspector.html',
})
export class RunInspector {
  readonly run = input.required<Run>();
  /** The current time (ticking), for the timers of a run that still goes on. */
  readonly now = input(Date.now());
  readonly events = input.required<readonly FactoryEvent[]>();

  private readonly inspector = inject(RunInspectorService);

  protected readonly text = TASK_DETAILS_TEXT.inspector;

  protected readonly layers = computed(() => this.inspector.buildLayers(this.events()));

  /** Steps of the run, newest first; each tool call carries what it returned. */
  protected readonly timeline = computed(() =>
    this.inspector.buildTimeline(this.events(), this.run().status === RunStatus.Running)
  );

  /** While the run goes on and nothing happened for a while: how long it has been quiet. */
  protected readonly quiet = computed(() => {
    if (this.run().status !== RunStatus.Running) return null;
    const last = this.events().at(-1)?.ts ?? this.run().startedAt;
    const ms = this.now() - Date.parse(last);
    return ms >= QUIET_AFTER_MS ? formatDuration(ms) : null;
  });

  protected readonly took = computed(() => {
    const run = this.run();
    const start = Date.parse(run.startedAt);
    if (Number.isNaN(start)) return null;
    return formatDuration((run.endedAt ? Date.parse(run.endedAt) : this.now()) - start);
  });

  protected readonly inputTokens = computed(() => {
    const usage = this.run().usage;
    return usage.input + usage.cacheRead + usage.cacheWrite;
  });
}
