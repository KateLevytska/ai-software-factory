import { describe, it, expect } from 'vitest';
import { listTaskActions } from './list-task-actions.util';
import { TaskState, HumanDecisionKind } from '@contracts';

describe('taskActions', () => {
  it('offers approve and send back while waiting for a human', () => {
    expect(listTaskActions(TaskState.Waiting)).toEqual({
      approve: true,
      resume: false,
      correct: true,
      comment: false,
      reopen: false,
      accept: false,
      needsHuman: true,
    });
  });

  it('offers only resume for a blocked task', () => {
    expect(listTaskActions(TaskState.Blocked)).toMatchObject({
      resume: true,
      correct: false,
      needsHuman: true,
    });
  });

  it('offers a note for the next attempt before a task runs, and nothing after it failed', () => {
    for (const state of [TaskState.Created, TaskState.Open, TaskState.Rework])
      expect(listTaskActions(state)).toMatchObject({
        comment: true,
        correct: false,
        needsHuman: false,
      });
    expect(listTaskActions(TaskState.Failed)).toEqual({
      approve: false,
      resume: false,
      correct: false,
      comment: false,
      reopen: false,
      accept: false,
      needsHuman: false,
    });
  });

  it('lets a human send running work back, also during review and testing, and reopen finished work', () => {
    for (const state of [
      TaskState.InProgress,
      TaskState.Validating,
      TaskState.Review,
      TaskState.ReadyToTest,
      TaskState.InTest,
    ])
      expect(listTaskActions(state).correct).toBe(true);
    expect(listTaskActions(TaskState.Done)).toMatchObject({
      [HumanDecisionKind.Reopen]: true,
      [HumanDecisionKind.Correct]: false,
    });
  });

  it('offers to accept merged work QA or the design review is left for, also after they sent it back', () => {
    for (const state of [TaskState.ReadyToTest, TaskState.InTest])
      expect(listTaskActions(state).accept).toBe(true);
    expect(listTaskActions(TaskState.Blocked).accept).toBe(false);
    expect(listTaskActions(TaskState.Blocked, true).accept).toBe(true);
    expect(listTaskActions(TaskState.Rework, true).accept).toBe(true);
    expect(listTaskActions(TaskState.InProgress, true).accept).toBe(false);
  });
});
