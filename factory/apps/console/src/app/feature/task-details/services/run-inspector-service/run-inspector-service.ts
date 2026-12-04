import { Service } from '@angular/core';
import type { FactoryEvent } from '@contracts';
import { describeEvent } from '@shared/utils/describe-event.util';
import { formatRepoPaths } from '@shared/utils/format-repo-paths.util';
import {
  CONTEXT_LAYERS,
  TASK_DETAILS_TEXT,
  TIMELINE_TYPES,
} from '../../models/task-details.constants';
import type {
  ContextLayerViewModel,
  ContextSource,
  TimelineLine,
} from '../../models/task-details.model';
import { EventType, ToolOutcome } from '@contracts';
import { PERCENT } from '@shared/models/units.constants';

const TEXT = TASK_DETAILS_TEXT.inspector;

/**
 * What the run inspector shows, from the events of one run: its context by layer and the
 * timeline of its steps with what each tool call returned. Pure functions of the events.
 */
@Service()
export class RunInspectorService {
  /** The layers of the run's context with their sources and share of the tokens. */
  buildLayers(events: readonly FactoryEvent[]): ContextLayerViewModel[] {
    const built = events.find(event => event.type === EventType.RunContextBuilt);
    const sources = (built?.data['sources'] ?? []) as readonly ContextSource[];
    const total = sum(sources) || 1;
    return CONTEXT_LAYERS.map(layer => {
      const items = sources.filter(source => source.layer === layer.id);
      return {
        ...layer,
        items,
        tokens: sum(items),
        share: Math.round((sum(items) / total) * PERCENT),
      };
    }).filter(layer => layer.items.length > 0);
  }

  /** Steps of the run, newest first; each tool call carries what it returned. */
  buildTimeline(events: readonly FactoryEvent[], running: boolean): TimelineLine[] {
    const results = this.mapResultsToCalls(events);
    return events
      .filter(event => TIMELINE_TYPES.has(event.type))
      .map(event => this.buildLine(event, results.get(event.seq) ?? null, running))
      .reverse();
  }

  /** A result belongs to the oldest call of the same tool that has none yet. */
  private mapResultsToCalls(events: readonly FactoryEvent[]): Map<number, FactoryEvent> {
    const results = new Map<number, FactoryEvent>();
    const waiting: FactoryEvent[] = [];
    for (const event of events) {
      if (event.type === EventType.RunToolCall) waiting.push(event);
      if (event.type !== EventType.RunToolResult) continue;
      const index = waiting.findIndex(call => call.data['tool'] === event.data['tool']);
      if (index >= 0) results.set(waiting.splice(index, 1)[0].seq, event);
    }
    return results;
  }

  private buildLine(
    event: FactoryEvent,
    result: FactoryEvent | null,
    running: boolean
  ): TimelineLine {
    const outcome = result ? (String(result.data['outcome']) as ToolOutcome) : null;
    return {
      seq: event.seq,
      ts: event.ts,
      text: describeEvent(event),
      result:
        event.type === EventType.RunToolCall ? this.describeResult(outcome, result, running) : null,
      failed: this.isFailed(event, outcome),
    };
  }

  /** `✓`, `failed · why`, `denied by the factory · why`, `…` while the run goes on. */
  private describeResult(
    outcome: ToolOutcome | null,
    result: FactoryEvent | null,
    running: boolean
  ): string | null {
    if (!outcome) return running ? TEXT.results.pending : null;
    if (outcome === ToolOutcome.Ok || !result) return TEXT.results[outcome];
    const detail = formatRepoPaths(String(result.data['detail']).replace('[factory policy] ', ''));
    return detail ? `${TEXT.results[outcome]} · ${detail}` : TEXT.results[outcome];
  }

  private isFailed(event: FactoryEvent, outcome: ToolOutcome | null): boolean {
    if (outcome === ToolOutcome.Error || outcome === ToolOutcome.Denied) return true;
    if (event.type === EventType.QualityCheck) return event.data['outcome'] === 'fail';
    return event.type === EventType.RepoChanged && Boolean(event.data['error']);
  }
}

const sum = (sources: readonly ContextSource[]): number =>
  sources.reduce((total, source) => total + source.tokens, 0);
