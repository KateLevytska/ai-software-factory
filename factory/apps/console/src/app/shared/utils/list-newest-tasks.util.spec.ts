import { describe, it, expect } from 'vitest';
import { AgentRole, TaskState } from '@contracts';
import { buildTask } from '../../testing/factory-builders';
import { listNewestTasks } from './list-newest-tasks.util';

describe('listNewestTasks', () => {
  it('puts the task changed last first', () => {
    const older = {
      ...buildTask('F-01', AgentRole.FrontendAgent, TaskState.Done),
      updatedAt: '2026-11-20T10:00:00.000Z',
    };
    const newer = {
      ...buildTask('F-02', AgentRole.FrontendAgent, TaskState.Done),
      updatedAt: '2026-11-21T10:00:00.000Z',
    };
    expect(listNewestTasks([older, newer]).map(task => task.id)).toEqual(['F-02', 'F-01']);
  });
});
