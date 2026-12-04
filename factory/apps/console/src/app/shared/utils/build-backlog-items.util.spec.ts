import { describe, it, expect } from 'vitest';
import { buildTask } from '../../testing/factory-builders';
import { buildBacklogItems } from './build-backlog-items.util';
import { AgentRole, TaskState, TaskPriority } from '@contracts';

describe('backlogItems', () => {
  it('lists CREATED tasks by priority then id, with the dependencies not done yet', () => {
    const tasks = [
      buildTask('B-01', AgentRole.BackendAgent, TaskState.InProgress),
      buildTask('B-03', AgentRole.BackendAgent, TaskState.Done),
      {
        ...buildTask('B-10', AgentRole.BackendAgent, TaskState.Created),
        dependsOn: ['B-01', 'B-03'],
      },
      { ...buildTask('B-02', AgentRole.BackendAgent, TaskState.Created), dependsOn: ['B-01'] },
      {
        ...buildTask('F-03', AgentRole.FrontendAgent, TaskState.Created),
        priority: TaskPriority.High,
      },
    ];
    const items = buildBacklogItems({
      tasks,
      runs: [],
      project: { running: true },
      now: 0,
    });
    expect(items.map(item => item.card.id)).toEqual(['F-03', 'B-02', 'B-10']);
    expect(items[2]?.waitsFor.map(dependency => dependency.id)).toEqual(['B-01']);
  });
});
