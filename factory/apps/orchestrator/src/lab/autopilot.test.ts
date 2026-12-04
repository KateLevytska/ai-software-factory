import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AgentRole, EventType, LabPlanStatus, LabStepKind, LabVerdict, RunStatus, type LabStepRequest } from '../../../../packages/contracts/src/index.ts';
import { EventBus } from '../events/event-bus.ts';
import { LabAutopilot } from './autopilot.ts';

/** A lab that records the steps it is asked for and a bus whose events the autopilot follows. */
function buildHarness(options: { verdict?: LabVerdict; taskRole?: AgentRole } = {}) {
  let seq = 0;
  const store = { appendEvent: (event: object) => ({ ...event, seq: ++seq, ts: 'now' }) };
  const bus = new EventBus(store as never);
  const steps: LabStepRequest[] = [];
  const created: object[] = [];
  const experiment = { id: 'LAB-01', task: { role: options.taskRole ?? AgentRole.FrontendAgent }, steps: [] as { kind: LabStepKind; verdict: LabVerdict | null }[] };
  const orchestrator = {
    createExperiment: (request: { start?: LabStepRequest }) => { created.push(request); if (request.start) steps.push(request.start); return created.length > 1 ? { ...experiment, id: `LAB-0${created.length}` } : experiment; },
    startLabStep: (_id: string, request: LabStepRequest) => { steps.push(request); return experiment; },
    describeLab: () => ({ experiments: [experiment] }),
  };
  const factory = { bus, orchestrator, quality: { [AgentRole.FrontendAgent]: {}, [AgentRole.FrontendReviewer]: {}, [AgentRole.BackendAgent]: {}, [AgentRole.BackendReviewer]: {}, [AgentRole.QaAgent]: {} } };
  const autopilot = new LabAutopilot(() => factory as never, join(mkdtempSync(join(tmpdir(), 'autopilot-')), 'plans.json'));
  autopilot.attach();
  const finish = (kind: LabStepKind, verdict: LabVerdict | null = null) => {
    experiment.steps.push({ kind, verdict: verdict ?? options.verdict ?? null });
    bus.publish({ type: EventType.LabStepFinished, projectId: 'p', taskId: 'LAB-01', runId: 'r', data: { kind, status: RunStatus.Succeeded, gatesPassed: true, verdict: experiment.steps.at(-1)?.verdict ?? null } });
  };
  return { autopilot, steps, finish, created };
}

test('execute → review → QA, then done', () => {
  const { autopilot, steps, finish } = buildHarness();
  autopilot.start({ task: {} as never, start: { role: AgentRole.FrontendAgent, model: 'claude-sonnet-5-5' }, plan: { review: true, qa: true } });
  finish(LabStepKind.Execute);
  assert.equal(steps.at(-1)?.role, AgentRole.FrontendReviewer);
  assert.equal(steps.at(-1)?.model, 'claude-sonnet-5-5');
  finish(LabStepKind.Review, LabVerdict.Approved);
  assert.equal(steps.at(-1)?.role, AgentRole.QaAgent);
  finish(LabStepKind.Verify);
  assert.equal(autopilot.list()[0]?.status, LabPlanStatus.Done);
  assert.equal(steps.length, 3);
});

test('changes requested: the executor again, up to the limit', () => {
  const { autopilot, steps, finish } = buildHarness();
  autopilot.start({ task: {} as never, start: { role: AgentRole.FrontendAgent }, plan: { review: true, qa: false, maxReworks: 1 } });
  finish(LabStepKind.Execute);
  finish(LabStepKind.Review, LabVerdict.ChangesRequested);
  assert.equal(steps.at(-1)?.role, AgentRole.FrontendAgent);
  assert.equal(autopilot.list()[0]?.stage, 'rework 1');
  finish(LabStepKind.Execute);
  finish(LabStepKind.Review, LabVerdict.ChangesRequested);
  assert.equal(autopilot.list()[0]?.status, LabPlanStatus.Done);
  assert.match(autopilot.list()[0]?.note ?? '', /still asks/);
  assert.equal(steps.length, 4);
});

test('a failed step ends the plan', () => {
  const { autopilot, steps } = buildHarness();
  autopilot.start({ task: {} as never, start: { role: AgentRole.FrontendAgent }, plan: { review: true, qa: true } });
  const factoryBus = (autopilot as unknown as { getFactory: () => { bus: EventBus } }).getFactory().bus;
  factoryBus.publish({ type: EventType.LabStepFinished, projectId: 'p', taskId: 'LAB-01', runId: 'r', data: { kind: LabStepKind.Execute, status: RunStatus.Failed } });
  assert.equal(autopilot.list()[0]?.status, LabPlanStatus.Failed);
  assert.equal(steps.length, 1);
});

test('full stack: the frontend agent continues on the backend experiment’s branch', () => {
  const { autopilot, steps, finish, created } = buildHarness({ taskRole: AgentRole.BackendAgent });
  autopilot.start({ task: { title: 'Rooms', description: 'd', role: AgentRole.BackendAgent, kind: 'endpoint', acceptanceCriteria: ['a'] }, start: { role: AgentRole.BackendAgent }, plan: { review: true, qa: true, fullstack: { frontendKind: 'new-routed-screen' } } });
  finish(LabStepKind.Execute);
  assert.equal(steps.at(-1)?.role, AgentRole.BackendReviewer);
  finish(LabStepKind.Review, LabVerdict.Approved);
  const frontend = created.at(-1) as { task?: { role: string; kind: string }; base?: { kind: string; experimentId?: string } };
  assert.equal(frontend.task?.role, AgentRole.FrontendAgent);
  assert.equal(frontend.task?.kind, 'new-routed-screen');
  assert.deepEqual(frontend.base, { kind: 'experiment', experimentId: 'LAB-01' });
  assert.equal(autopilot.list()[0]?.continuedIn, 'LAB-02');
  assert.equal(autopilot.list()[1]?.review, true);
});
