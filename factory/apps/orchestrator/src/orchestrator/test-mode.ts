// Test mode of the frontend (owner's decision, 21.11): a frontend task whose backend is not ready
// yet is built and checked on mocks of the API contract, which the frontend agent itself writes
// (FE-DATA-07, skill fe-contract-mocks) and serves in the `mock` configuration.
import { AgentRole, TaskState, type Task } from '../../../../packages/contracts/src/index.ts';

/** The skill-index row that adds the skill of contract mocks to a task's skills. */
export const CONTRACT_MOCKS_KIND = 'Contract mocks (test mode)';

/** A backend task the frontend task waits for, as the frontend agent is told about it. */
export interface PendingBackend {
  readonly id: string;
  readonly title: string;
  readonly operations: readonly string[];
}

/** Every task the task depends on, directly or through others. */
function collectDependencies(task: Task, byId: ReadonlyMap<string, Task>): Task[] {
  const seen = new Set<string>();
  const queue = [...task.dependsOn];
  while (queue.length) {
    const id = queue.shift() ?? '';
    const dependency = byId.get(id);
    if (seen.has(id) || !dependency) continue;
    seen.add(id);
    queue.push(...dependency.dependsOn);
  }
  return [...seen].flatMap(id => byId.get(id) ?? []);
}

const sharesUseCase = (task: Task, other: Task): boolean =>
  (task.covers ?? []).some(useCase => (other.covers ?? []).includes(useCase));

/**
 * The backend tasks a frontend task needs that are not DONE: those it depends on (through any
 * task) and those that deliver the same use cases. Empty for any other role.
 */
export function findPendingBackend(task: Task, backlog: readonly Task[]): PendingBackend[] {
  if (task.role !== AgentRole.FrontendAgent) return [];
  const byId = new Map(backlog.map(item => [item.id, item]));
  const needed = [
    ...collectDependencies(task, byId),
    ...backlog.filter(item => sharesUseCase(task, item)),
  ];
  const pending = needed.filter(
    item => item.role === AgentRole.BackendAgent && item.state !== TaskState.Done
  );
  return [...new Map(pending.map(item => [item.id, item])).values()].map(item => ({
    id: item.id,
    title: item.title,
    operations: item.operations ?? [],
  }));
}

/** The task as the agent reads it in test mode: the skill of contract mocks is among its skills. */
export function addContractMocks(task: Task): Task {
  const kinds = task.additionalKinds ?? [];
  return kinds.includes(CONTRACT_MOCKS_KIND)
    ? task
    : { ...task, additionalKinds: [...kinds, CONTRACT_MOCKS_KIND] };
}

/**
 * How the agent reads a task: in test mode, the task with the contract-mocks skill and the
 * backend tasks it waits for; otherwise the task as it is.
 */
export function readInTestMode(
  task: Task,
  backlog: readonly Task[]
): { readonly task: Task; readonly testMode?: { readonly pendingBackend: PendingBackend[] } } {
  const pendingBackend = findPendingBackend(task, backlog);
  return pendingBackend.length
    ? { task: addContractMocks(task), testMode: { pendingBackend } }
    : { task };
}
