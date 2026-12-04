import { Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import type { ProjectSummary } from '@contracts';
import { formatDuration } from '@shared/utils/format-duration.util';
import { OVERVIEW_TEXT } from '../../models/overview.constants';
import { PERCENT } from '@shared/models/units.constants';

/**
 * Headline metrics of the project (thesis table 3.5): progress, runs, reworks, the
 * person's decisions (approvals, answers and corrections apart), tokens, cost with
 * how it is billed, and time split into agents, checks and waiting for the person.
 */
@Component({
  selector: 'fc-kpi-tiles',
  imports: [DecimalPipe],
  templateUrl: './kpi-tiles.html',
})
export class KpiTiles {
  readonly project = input.required<ProjectSummary>();
  /** The current time (ticking), for the elapsed time of a project that still runs. */
  readonly now = input(Date.now());

  protected readonly text = OVERVIEW_TEXT.kpi;
  protected readonly totals = computed(() => this.project().totals);
  protected readonly billing = computed(() => this.text.billing[this.project().provider]);
  protected readonly progress = computed(() => {
    const { done, tasks } = this.totals();
    return tasks ? Math.round((done / tasks) * PERCENT) : 0;
  });
  protected readonly time = computed(() => {
    const timing = this.project().timing;
    if (!timing?.startedAt) return null;
    const finished = this.totals().tasks > 0 && this.totals().done === this.totals().tasks;
    return {
      // The headline is work time: at least one agent worked, without pauses and nights.
      work: formatDuration(timing.workMs),
      elapsed: formatDuration(
        finished ? timing.elapsedMs : this.now() - Date.parse(timing.startedAt)
      ),
      agents: formatDuration(timing.agentMs),
      checks: formatDuration(timing.checksMs),
      human: formatDuration(timing.humanMs),
    };
  });
}
