import { describe, it, expect } from 'vitest';
import { ApiReadiness } from '@shared/models/api-readiness.enum';
import { NO_TASK } from '@shared/models/api-readiness.constants';
import type { ApiGroupViewModel } from '@shared/models/open-api.model';
import { buildReadyGroups } from './build-ready-groups.util';

const buildOperation = (id: string) => ({ id }) as ApiGroupViewModel['operations'][number];
const groups: ApiGroupViewModel[] = [
  { tag: 'Rooms', operations: [buildOperation('GET /rooms'), buildOperation('POST /rooms')] },
  { tag: 'Admin', operations: [buildOperation('GET /admin')] },
];
const readiness = new Map([
  ['GET /rooms', { readiness: ApiReadiness.Ready, task: 'B-01 · Done' }],
  ['POST /rooms', { readiness: ApiReadiness.InProgress, task: 'B-02 · In progress' }],
]);

describe('readyGroups', () => {
  it('gives every operation its readiness, and "no task" to an operation no task lists', () => {
    const [rooms, admin] = buildReadyGroups(groups, readiness, false);
    expect(rooms?.operations.map(item => item.readiness.readiness)).toEqual([
      ApiReadiness.Ready,
      ApiReadiness.InProgress,
    ]);
    expect(admin?.operations[0]?.readiness).toEqual({
      readiness: ApiReadiness.Unplanned,
      task: NO_TASK,
    });
  });

  it('keeps only what runs now and drops groups left empty', () => {
    const shown = buildReadyGroups(groups, readiness, true);
    expect(shown.map(group => group.tag)).toEqual(['Rooms']);
    expect(shown[0]?.operations.map(item => item.operation.id)).toEqual(['GET /rooms']);
  });
});
