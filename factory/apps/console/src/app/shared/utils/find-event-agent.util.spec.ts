import { describe, it, expect } from 'vitest';
import type { FactoryEvent } from '@contracts';
import { findEventAgent } from './find-event-agent.util';
import { EventType, AgentRole } from '@contracts';

const buildEvent = (agent: AgentRole | null | undefined, runId: string | null): FactoryEvent => ({
  seq: 1,
  ts: '',
  type: EventType.RunToolCall,
  projectId: 'p',
  taskId: 'F-04',
  runId,
  ...(agent === undefined ? {} : { agent }),
  data: {},
});

describe('eventAgent', () => {
  const runs = new Map<string, AgentRole>([['R-F-04-1-review', AgentRole.ReviewAgent]]);

  it('uses the agent the orchestrator recorded on the event', () => {
    expect(findEventAgent(buildEvent(AgentRole.FrontendAgent, 'R-F-04-1'), runs)).toBe(
      'frontend-agent'
    );
  });

  it('falls back to the role of the run for older events', () => {
    expect(findEventAgent(buildEvent(undefined, 'R-F-04-1-review'), runs)).toBe('review-agent');
  });

  it('returns null for factory-wide events', () => {
    expect(findEventAgent(buildEvent(undefined, null), runs)).toBeNull();
  });
});
