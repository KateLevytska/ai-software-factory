// The Factory's concurrency counts tasks it works on, not tasks that only wait for their role's
// agent (run-4, case 35: four tasks queued for one QA kept every executor idle).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AgentRole } from '../../../../packages/contracts/src/index.ts';
import type { OrchestratorDeps } from './orchestrator.types.ts';
import { TaskKernel } from './task-kernel.ts';

const QA_SLOT = { role: AgentRole.QaAgent, lane: null };

const buildKernel = (): TaskKernel =>
  new TaskKernel({ policy: { concurrency: 2, perRole: 1 } } as unknown as OrchestratorDeps);

const activate = (kernel: TaskKernel, taskId: string): AbortController => {
  const controller = new AbortController();
  kernel.active.set(taskId, { runId: `R-${taskId}`, controller, role: null });
  return controller;
};

test('a task waiting for its role takes no concurrency; it counts again once its agent works', async () => {
  const kernel = buildKernel();
  activate(kernel, 'B-03');
  await kernel.claimRole('B-03', QA_SLOT, new AbortController().signal);
  const waiting = ['B-04', 'B-05', 'F-02'].map(taskId => ({
    taskId,
    controller: activate(kernel, taskId),
  }));
  const claims = waiting.map(({ taskId, controller }) =>
    kernel.claimRole(taskId, QA_SLOT, controller.signal)
  );
  await Promise.resolve();
  assert.equal(kernel.active.size, 4);
  assert.equal(kernel.countBusyTasks(), 1, 'only B-03, whose QA works, is busy');

  kernel.releaseRole('B-03');
  kernel.active.delete('B-03');
  await claims[0];
  assert.equal(kernel.countBusyTasks(), 1, 'B-04 got the QA slot; the others still wait');
  for (const { controller } of waiting) controller.abort();
  await Promise.all(claims);
});

test('QA verifies a frontend and a backend task at once, one agent per layer (run-4, case 31)', async () => {
  const kernel = buildKernel();
  const claim = (taskId: string, lane: string, controller = activate(kernel, taskId)) =>
    kernel.claimRole(taskId, { role: AgentRole.QaAgent, lane }, controller.signal);
  await claim('F-02', 'User journey');
  await claim('B-04', 'API acceptance suite');
  assert.equal(kernel.countRoleAgents(AgentRole.QaAgent, null, 'User journey'), 1);
  assert.equal(kernel.countRoleAgents(AgentRole.QaAgent, null, 'API acceptance suite'), 1);
  const controller = activate(kernel, 'B-05');
  let started = false;
  const waiting = claim('B-05', 'API acceptance suite', controller).then(() => (started = true));
  await Promise.resolve();
  assert.equal(started, false, 'a second backend verification waits for the backend QA');
  kernel.releaseRole('B-04');
  await waiting;
  assert.equal(started, true);
});

test("a role's own limit overrides perRole: two QA reviewers at once, still one executor", async () => {
  const kernel = new TaskKernel({
    policy: { concurrency: 4, perRole: 1, perRoleLimits: { [AgentRole.QaReviewer]: 2 } },
  } as unknown as OrchestratorDeps);
  assert.equal(kernel.limitOf(AgentRole.QaReviewer), 2);
  assert.equal(kernel.limitOf(AgentRole.QaAgent), 1);
  assert.equal(kernel.limitOf(AgentRole.BackendAgent), 1);
  const review = { role: AgentRole.QaReviewer, lane: null };
  for (const taskId of ['B-03', 'B-04']) {
    activate(kernel, taskId);
    await kernel.claimRole(taskId, review, new AbortController().signal);
  }
  assert.equal(kernel.countRoleAgents(AgentRole.QaReviewer), 2, 'both review at once');
  const third = activate(kernel, 'B-05');
  let claimed = false;
  const claim = kernel.claimRole('B-05', review, third.signal).then(() => (claimed = true));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(claimed, false, 'a third waits');
  kernel.releaseRole('B-03');
  await claim;
  assert.equal(claimed, true);
});

test('runs waiting for a role are counted, so the scheduler leaves them the slot (run-12: merges starved)', async () => {
  const kernel = buildKernel();
  const backend = { role: AgentRole.BackendAgent, lane: null };
  activate(kernel, 'B-07');
  await kernel.claimRole('B-07', backend, new AbortController().signal);
  const merge = activate(kernel, 'B-08');
  const claim = kernel.claimRole('B-08', backend, merge.signal);
  await Promise.resolve();
  assert.equal(kernel.countRoleWaiters(AgentRole.BackendAgent), 1, 'the merge of B-08 waits');
  assert.equal(kernel.countRoleWaiters(AgentRole.QaAgent), 0, 'another role has no waiter');
  assert.equal(kernel.countRoleWaiters(AgentRole.BackendAgent, 'API acceptance suite'), 0);

  kernel.releaseRole('B-07');
  await claim;
  assert.equal(kernel.countRoleWaiters(AgentRole.BackendAgent), 0, 'the merge took the slot');
  assert.equal(kernel.countRoleAgents(AgentRole.BackendAgent), 1);
});

test('a freed slot goes to the run that waited first, not to one that came later (run-12: B-10 gates)', async () => {
  const kernel = buildKernel();
  const qa = { role: AgentRole.QaAgent, lane: 'API acceptance suite' };
  activate(kernel, 'B-25');
  await kernel.claimRole('B-25', qa, new AbortController().signal);
  const order: string[] = [];
  const claimFor = (taskId: string) =>
    kernel.claimRole(taskId, qa, activate(kernel, taskId).signal).then(() => order.push(taskId));
  const gatesOfB10 = claimFor('B-10');
  await Promise.resolve();
  const qaOfB11 = claimFor('B-11');
  await Promise.resolve();

  kernel.releaseRole('B-25');
  await gatesOfB10;
  await Promise.resolve();
  assert.deepEqual(order, ['B-10'], 'B-10 came first; B-11 still waits');
  assert.equal(kernel.countRoleWaiters(AgentRole.QaAgent, 'API acceptance suite'), 1);

  kernel.releaseRole('B-10');
  await qaOfB11;
  assert.deepEqual(order, ['B-10', 'B-11']);
});

test('the gates of a finished QA run go before a new QA agent that waited longer (run-12, 19:51 restart)', async () => {
  const kernel = buildKernel();
  const qa = { role: AgentRole.QaAgent, lane: 'API acceptance suite' };
  activate(kernel, 'B-19');
  await kernel.claimRole('B-19', qa, new AbortController().signal);
  const order: string[] = [];
  const claimFor = (taskId: string, priority: boolean) =>
    kernel
      .claimRole(taskId, { ...qa, priority }, activate(kernel, taskId).signal)
      .then(() => order.push(taskId));
  const qaOfB15 = claimFor('B-15', false);
  await Promise.resolve();
  const gatesOfB17 = claimFor('B-17', true);
  await Promise.resolve();

  kernel.releaseRole('B-19');
  await gatesOfB17;
  await Promise.resolve();
  assert.deepEqual(order, ['B-17'], 'the gates came later but finish work: they go first');
  kernel.releaseRole('B-17');
  await qaOfB15;
  assert.deepEqual(order, ['B-17', 'B-15']);
});

test('a waiter that is stopped leaves the queue, and the next one gets the slot', async () => {
  const kernel = buildKernel();
  activate(kernel, 'B-01');
  await kernel.claimRole('B-01', QA_SLOT, new AbortController().signal);
  const stopped = activate(kernel, 'B-02');
  const first = kernel.claimRole('B-02', QA_SLOT, stopped.signal);
  const second = kernel.claimRole('B-03', QA_SLOT, activate(kernel, 'B-03').signal);
  await Promise.resolve();
  stopped.abort();
  await first;
  kernel.releaseRole('B-02');
  kernel.releaseRole('B-01');
  await second;
  assert.equal(kernel.countRoleWaiters(AgentRole.QaAgent), 0);
});
