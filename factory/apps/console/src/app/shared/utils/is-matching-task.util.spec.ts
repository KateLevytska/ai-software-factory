import { describe, it, expect } from 'vitest';
import type { Run, Task } from '@contracts';
import { isMatchingTask } from './is-matching-task.util';
import { AgentRole } from '@contracts';

const task = {
  id: 'F-02',
  title: 'Sign-in page',
  description: 'Email and password form',
  role: AgentRole.FrontendAgent,
} as Task;
const runs = [{ taskId: 'F-02', role: AgentRole.QaAgent }] as Run[];

describe('taskMatches', () => {
  it('matches every word in the id, title or description, in any case', () => {
    expect(isMatchingTask(task, 'sign PASSWORD', runs)).toBe(true);
    expect(isMatchingTask(task, 'f-02', runs)).toBe(true);
    expect(isMatchingTask(task, 'sign booking', runs)).toBe(false);
  });

  it('matches the agent that owns the task or has run on it', () => {
    expect(isMatchingTask(task, 'frontend', runs)).toBe(true);
    expect(isMatchingTask(task, 'qa-agent', runs)).toBe(true);
    expect(isMatchingTask(task, 'backend-agent', runs)).toBe(false);
  });

  it('matches everything when the search is empty', () => {
    expect(isMatchingTask(task, '  ', [])).toBe(true);
  });
});
