import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AgentRole, TaskState, type Task } from '../../../../packages/contracts/src/index.ts';
import { CONTRACT_MOCKS_KIND, findPendingBackend, readInTestMode } from './test-mode.ts';

const buildTask = (id: string, role: AgentRole, change: Partial<Task> = {}): Task => ({
  id,
  projectId: 'hotel-booking',
  title: id,
  role,
  kind: 'k',
  state: TaskState.Created,
  dependsOn: [],
  acceptanceCriteria: [],
  domainRules: [],
  gate: null,
  attempt: 0,
  blockedReason: null,
  updatedAt: '',
  ...change,
});

test('a frontend task waits for the backend it depends on, through any task, or shares a use case with', () => {
  const backlog = [
    buildTask('B-01', AgentRole.BackendAgent, { operations: ['GET /rooms'] }),
    buildTask('B-02', AgentRole.BackendAgent, { state: TaskState.Done }),
    buildTask('B-03', AgentRole.BackendAgent, { covers: ['UC-4'] }),
    buildTask('F-01', AgentRole.FrontendAgent, { dependsOn: ['B-01'] }),
  ];
  const screen = buildTask('F-02', AgentRole.FrontendAgent, {
    dependsOn: ['F-01', 'B-02'],
    covers: ['UC-4'],
  });
  assert.deepEqual(
    findPendingBackend(screen, backlog).map(task => [task.id, task.operations]),
    [
      ['B-01', ['GET /rooms']],
      ['B-03', []],
    ]
  );
  const read = readInTestMode(screen, backlog);
  assert.ok(read.task.additionalKinds?.includes(CONTRACT_MOCKS_KIND));
  assert.equal(read.testMode?.pendingBackend.length, 2);
});

test('no test mode once the backend is done, nor for other roles', () => {
  const done = [buildTask('B-01', AgentRole.BackendAgent, { state: TaskState.Done })];
  const screen = buildTask('F-01', AgentRole.FrontendAgent, { dependsOn: ['B-01'] });
  assert.deepEqual(readInTestMode(screen, done), { task: screen });
  const pending = [buildTask('B-01', AgentRole.BackendAgent)];
  const qa = buildTask('Q-01', AgentRole.QaAgent, { dependsOn: ['B-01'] });
  assert.deepEqual(findPendingBackend(qa, pending), []);
});
