import type { AgentRole, FactoryEvent, Run, Task, TaskState } from '@contracts';
import { ProviderKind } from '@contracts';

/** A task of the demo backlog with only the fields a test cares about. */
export const buildTask = (id: string, role: AgentRole, state: TaskState): Task => ({
  id,
  projectId: 'hotel-booking',
  title: `Task ${id}`,
  role,
  kind: 'k',
  state,
  dependsOn: [],
  acceptanceCriteria: [],
  domainRules: [],
  gate: null,
  attempt: 1,
  blockedReason: null,
  updatedAt: '',
});

/** What a test says about a run; the rest is filled in. */
export interface RunSpec {
  readonly id: string;
  readonly taskId: string;
  readonly role: AgentRole;
  readonly status: Run['status'];
  readonly costUsd?: number;
}

/** A run of `role` on `taskId`. */
export const buildRun = ({ id, taskId, role, status, costUsd = 0 }: RunSpec): Run => ({
  id,
  taskId,
  attempt: 1,
  role,
  provider: ProviderKind.Fake,
  model: 'm',
  status,
  startedAt: '',
  endedAt: null,
  usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  costUsd,
  turns: 1,
  skills: [],
  contextTokens: 0,
});

/** Where an event happened and what it says; everything is optional. */
export interface EventSpec {
  readonly taskId?: string | null;
  readonly runId?: string | null;
  readonly data?: Record<string, unknown>;
  readonly agent?: AgentRole;
}

/** An event of the factory log. */
export const buildEvent = (
  seq: number,
  type: FactoryEvent['type'],
  { taskId = null, runId = null, data = {}, agent }: EventSpec = {}
): FactoryEvent => ({
  seq,
  ts: '',
  type,
  projectId: 'hotel-booking',
  taskId,
  runId,
  ...(agent ? { agent } : {}),
  data,
});
