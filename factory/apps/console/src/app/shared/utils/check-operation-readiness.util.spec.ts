import { describe, it, expect } from 'vitest';
import type { Task } from '@contracts';
import { ApiReadiness } from '@shared/models/api-readiness.enum';
import { checkOperationReadiness } from './check-operation-readiness.util';
import { TaskState } from '@contracts';

const buildTask = (id: string, state: Task['state'], operations: string[]): Task =>
  ({ id, state, operations }) as unknown as Task;

describe('operationReadiness', () => {
  it('is ready when its task is done, in progress or planned otherwise; the least finished task wins', () => {
    const map = checkOperationReadiness([
      buildTask('B-01', TaskState.Done, ['GET /health']),
      buildTask('B-02', TaskState.InProgress, ['POST /auth/sign-out']),
      buildTask('B-07', TaskState.Created, ['GET /me']),
      buildTask('B-08', TaskState.Done, ['GET /me']),
    ]);
    expect(map.get('GET /health')).toEqual({ readiness: ApiReadiness.Ready, task: 'B-01 · Done' });
    expect(map.get('POST /auth/sign-out')?.readiness).toBe(ApiReadiness.InProgress);
    expect(map.get('GET /me')).toEqual({ readiness: ApiReadiness.Planned, task: 'B-07 · Backlog' });
    expect(map.has('GET /rooms')).toBe(false);
  });
});
