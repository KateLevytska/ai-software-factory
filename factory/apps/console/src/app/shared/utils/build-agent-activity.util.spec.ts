import { describe, it, expect } from 'vitest';
import { buildEvent, buildRun, buildTask } from '../../testing/factory-builders';
import { buildAgentActivity } from './build-agent-activity.util';
import { AgentRole, TaskState, RunStatus, EventType } from '@contracts';

describe('agentActivity', () => {
  const tasks = [
    buildTask('F-03', AgentRole.FrontendAgent, TaskState.Done),
    buildTask('F-04', AgentRole.FrontendAgent, TaskState.Review),
    buildTask('B-01', AgentRole.BackendAgent, TaskState.InProgress),
  ];
  const runs = [
    buildRun({
      id: 'R-F-03-1',
      taskId: 'F-03',
      role: AgentRole.FrontendAgent,
      status: RunStatus.Succeeded,
      costUsd: 0.1,
    }),
    buildRun({
      id: 'R-F-04-1',
      taskId: 'F-04',
      role: AgentRole.FrontendAgent,
      status: RunStatus.Succeeded,
      costUsd: 0.2,
    }),
    buildRun({
      id: 'R-F-04-1-review',
      taskId: 'F-04',
      role: AgentRole.ReviewAgent,
      status: RunStatus.Running,
      costUsd: 0.05,
    }),
    buildRun({
      id: 'R-B-01-1',
      taskId: 'B-01',
      role: AgentRole.BackendAgent,
      status: RunStatus.Running,
    }),
  ];
  const events = [
    buildEvent(1, EventType.RunToolCall, {
      taskId: 'B-01',
      runId: 'R-B-01-1',
      data: { tool: 'Write' },
      agent: AgentRole.BackendAgent,
    }),
    buildEvent(2, EventType.RunUsage, {
      taskId: 'B-01',
      runId: 'R-B-01-1',
      data: {},
      agent: AgentRole.BackendAgent,
    }),
    buildEvent(3, EventType.RunToolCall, {
      taskId: 'F-04',
      runId: 'R-F-04-1-review',
      data: { tool: 'Read' },
    }),
  ];
  const byRole = Object.fromEntries(
    buildAgentActivity(tasks, runs, events).map(activity => [activity.role, activity])
  );

  it('has one entry per role, idle roles included', () => {
    expect(Object.keys(byRole)).toHaveLength(10);
    expect(byRole['product-analyst']).toMatchObject({ working: [], lastEvent: null, runs: 0 });
  });

  it('shows what each role is running now', () => {
    expect(byRole['backend-agent']?.working).toEqual(['B-01']);
    expect(byRole['review-agent']?.working).toEqual(['F-04']);
    expect(byRole['frontend-agent']?.working).toEqual([]);
  });

  it('takes the latest visible action of the role, skipping token usage', () => {
    expect(byRole['backend-agent']?.lastEvent?.seq).toBe(1);
    expect(byRole['review-agent']?.lastEvent?.seq).toBe(3);
  });

  it('counts runs, owned tasks and cost per role', () => {
    expect(byRole['frontend-agent']).toMatchObject({
      runs: 2,
      openTasks: 1,
      doneTasks: 1,
      costUsd: 0.3,
    });
  });
});
