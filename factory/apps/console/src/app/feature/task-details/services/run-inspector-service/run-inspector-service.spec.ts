import { describe, it, expect } from 'vitest';
import type { FactoryEvent } from '@contracts';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import { RunInspectorService } from './run-inspector-service';

const buildEvent = (seq: number, type: string, data: Record<string, unknown> = {}): FactoryEvent =>
  ({ seq, ts: '2026-11-19T10:00:00Z', type, data }) as unknown as FactoryEvent;
const TEXT = TASK_DETAILS_TEXT.inspector;

describe('RunInspectorService', () => {
  const inspector = new RunInspectorService();

  it('gives each tool call the result of the same tool, oldest call first', () => {
    const lines = inspector.buildTimeline(
      [
        buildEvent(1, 'run.tool_call', { tool: 'Bash' }),
        buildEvent(2, 'run.tool_call', { tool: 'Bash' }),
        buildEvent(3, 'run.tool_result', {
          tool: 'Bash',
          outcome: 'denied',
          detail: '[factory policy] outside the repo',
        }),
      ],
      true
    );
    expect(lines.map(line => [line.seq, line.result, line.failed])).toEqual([
      [2, TEXT.results.pending, false],
      [1, `${TEXT.results.denied} · outside the repo`, true],
    ]);
  });

  it('marks a failed check and shares the context tokens by layer', () => {
    const events = [
      buildEvent(1, 'run.context_built', {
        sources: [
          { layer: 'core', ref: 'a', tokens: 300 },
          { layer: 'task', ref: 'b', tokens: 100 },
        ],
      }),
      buildEvent(2, 'quality.check', { outcome: 'fail' }),
    ];
    expect(inspector.buildTimeline(events, false)[0]?.failed).toBe(true);
    expect(inspector.buildLayers(events).map(layer => [layer.id, layer.share])).toEqual([
      ['core', 75],
      ['task', 25],
    ]);
  });
});
