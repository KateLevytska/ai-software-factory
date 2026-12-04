import { Component, computed, input } from '@angular/core';
import type { AgentAnalytics } from '@contracts';
import { AgentMark } from '@shared/ui/agent-mark/agent-mark';
import { ANALYTICS_TEXT } from '../../models/lab.constants';
import { buildAgentAnalyticsRow } from '../../utils/describe-run-analytics.util';

/** Each agent's averages over its runs in the lab, side by side, with the downloads. */
@Component({
  selector: 'fc-agent-analytics',
  imports: [AgentMark],
  templateUrl: './agent-analytics.html',
})
export class AgentAnalyticsTable {
  readonly agents = input.required<readonly AgentAnalytics[]>();
  readonly urls = input.required<{ readonly json: string; readonly csv: string }>();

  protected readonly text = ANALYTICS_TEXT;
  protected readonly rows = computed(() => this.agents().map(buildAgentAnalyticsRow));
}
