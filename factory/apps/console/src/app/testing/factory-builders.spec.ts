import { describe, it, expect } from 'vitest';
import { buildEvent, buildRun, buildTask } from './factory-builders';
import { AgentRole, TaskState, RunStatus, EventType } from '@contracts';

describe('factory builders', () => {
  it('build a task, a run and an event with the given identity', () => {
    expect(buildTask('F-04', AgentRole.FrontendAgent, TaskState.Review)).toMatchObject({
      id: 'F-04',
      role: 'frontend-agent',
      state: 'REVIEW',
    });
    expect(
      buildRun({
        id: 'R-F-04-1',
        taskId: 'F-04',
        role: AgentRole.ReviewAgent,
        status: RunStatus.Running,
        costUsd: 0.2,
      })
    ).toMatchObject({
      taskId: 'F-04',
      role: 'review-agent',
      status: 'running',
      costUsd: 0.2,
    });
    expect(
      buildEvent(1, EventType.RunStarted, {
        taskId: 'F-04',
        runId: 'R-F-04-1',
        data: {},
        agent: AgentRole.FrontendAgent,
      }).agent
    ).toBe('frontend-agent');
    expect('agent' in buildEvent(2, EventType.FactoryIdle, { data: {} })).toBe(false);
  });
});
