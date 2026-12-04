// Validates a product workspace with the Factory's real quality gates: runs the
// demo backlog through the one orchestrator (fake agent, real Quality Service of
// every role that has a workspace), approves human gates automatically, and
// prints and saves a per-task gate report. Tasks of roles without a workspace
// are skipped (treated as done).
//
//   node src/validate.ts                      # frontend: <factory>/sandbox
//   node src/validate.ts --frontend <dir>     # any frontend root of the stack
//   node src/validate.ts --backend <dir>      # also validate a backend root
//   node src/validate.ts --backend <dir> --no-frontend
//   node src/validate.ts --qa <dir>            # QA suites against API_URL / BASE_URL
//   node src/validate.ts --task F-02 --rework # one task; allow automatic reworks
//
// Exit code 1 when any task ends with a failed blocking gate.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  AgentRole,
  EventType,
  GateOutcome,
  HumanDecisionKind,
  TaskState,
  type FactoryEvent,
  type Task,
} from '../../../packages/contracts/src/index.ts';
import { BaselineSource, createFactory, FACTORY_ROOT } from './factory.ts';
import { QualityMode, type GateCheck } from './quality/quality-service.ts';

const PROJECT = 'hotel-booking';
const MS_PER_SECOND = 1000;
const JSON_INDENT = 2;
const GATE_COLUMN = 19;
const TABLE_COLUMN = 9;
const TASK_COLUMN = 6;
const DETAIL_LENGTH = 160;
/** The states a task's line in the log ends with. */
const REPORTED_STATES: ReadonlySet<string> = new Set([
  TaskState.Done,
  TaskState.Blocked,
  TaskState.Waiting,
  TaskState.Rework,
]);
const OUTCOME_MARK: Readonly<Record<GateOutcome, string>> = {
  [GateOutcome.Pass]: '✓',
  [GateOutcome.Fail]: '✗',
  [GateOutcome.Skipped]: '–',
};
/** A QA task blocked by open defects ran valid tests on a product that fails them. */
const OPEN_DEFECTS = /^defects/;
const HANDBACK = 'handback';

const { values } = parseArgs({
  options: {
    frontend: { type: 'string', default: join(FACTORY_ROOT, 'sandbox') },
    'no-frontend': { type: 'boolean', default: false },
    backend: { type: 'string' },
    qa: { type: 'string' },
    contract: { type: 'string' },
    task: { type: 'string', multiple: true },
    rework: { type: 'boolean', default: false },
    'no-cache': { type: 'boolean', default: false },
    report: { type: 'string' },
    json: { type: 'boolean', default: false },
  },
});

const roots: Partial<Record<AgentRole, string>> = {
  ...(values['no-frontend'] ? {} : { [AgentRole.FrontendAgent]: resolve(values.frontend) }),
  ...(values.backend ? { [AgentRole.BackendAgent]: resolve(values.backend) } : {}),
  ...(values.qa ? { [AgentRole.QaAgent]: resolve(values.qa) } : {}),
};
const onlyTasks = new Set(values.task ?? []);
const factory = createFactory({
  ...(roots[AgentRole.FrontendAgent] ? { frontendRoot: roots[AgentRole.FrontendAgent] } : {}),
  ...(roots[AgentRole.BackendAgent] ? { backendRoot: roots[AgentRole.BackendAgent] } : {}),
  ...(roots[AgentRole.QaAgent] ? { qaRoot: roots[AgentRole.QaAgent] } : {}),
  ...(values.contract ? { contractPath: resolve(values.contract) } : {}),
  reuseUnchanged: !values['no-cache'],
  ...(values.rework ? {} : { maxAutoRework: 0 }),
  concurrency: 1,
  // Validation starts from the approved baseline and judges the executors' gates only:
  // no analyst, architect or (scripted) review agent in the loop.
  baseline: BaselineSource.Approved,
  agents: [],
});

const log = (line: string): void => {
  if (!values.json) process.stderr.write(`${line}\n`);
};
const formatSeconds = (ms: number): string => (ms / MS_PER_SECOND).toFixed(1);
const markOf = (outcome: GateOutcome): string => OUTCOME_MARK[outcome];

// Runs only the selected tasks, or the tasks of roles that have a real workspace;
// everything else is marked DONE up front so dependencies are satisfied.
const isValidated = (task: Pick<Task, 'id' | 'role'>): boolean =>
  onlyTasks.size
    ? onlyTasks.has(task.id)
    : factory.quality[task.role]?.mode === QualityMode.Workspace;
for (const task of factory.store.listTasks(PROJECT).filter(candidate => !isValidated(candidate)))
  factory.store.saveTask({ ...task, state: TaskState.Done, updatedAt: new Date().toISOString() });

/** The gate checks of each task's last attempt, written to the log as they come. */
class ValidationLog {
  readonly checks = new Map<string, { attempt: number; checks: GateCheck[] }>();

  readEvent(event: FactoryEvent): void {
    const task = event.taskId ?? '';
    if (event.type === EventType.RunStarted) this.startAttempt(task, Number(event.data['attempt']));
    if (event.type === EventType.QualityCheck)
      this.addCheck(task, event.data as unknown as GateCheck);
    if (event.type === EventType.TaskStateChanged && REPORTED_STATES.has(String(event.data['to'])))
      log(`  → ${String(event.data['to'])}`);
  }

  private startAttempt(task: string, attempt: number): void {
    this.checks.set(task, { attempt, checks: [] });
    log(`\n▶ ${task} attempt ${attempt}`);
  }

  private addCheck(task: string, check: GateCheck): void {
    this.checks.get(task)?.checks.push(check);
    const time = check.durationMs >= MS_PER_SECOND ? ` ${formatSeconds(check.durationMs)} s` : '';
    const reused = check.cached ? ' (reused)' : '';
    const detail =
      check.outcome === GateOutcome.Pass
        ? ''
        : `  ${(check.detail.split('\n')[0] ?? '').slice(0, DETAIL_LENGTH)}`;
    log(`  ${markOf(check.outcome)} ${check.gate.padEnd(GATE_COLUMN)}${reused}${time}${detail}`);
  }
}

const validationLog = new ValidationLog();
factory.bus.subscribe(event => validationLog.readEvent(event));

for (const service of Object.values(factory.quality)) {
  const root = roots[service.role] ?? roots[AgentRole.FrontendAgent];
  log(
    `${service.role}: ${service.mode === QualityMode.Workspace ? `real gates on ${root}` : 'scripted gates'}`
  );
}

/** Runs the backlog to its end, approving every human gate on the way. */
async function runBacklog(): Promise<void> {
  factory.orchestrator.start();
  for (;;) {
    await factory.orchestrator.waitUntilIdle();
    const waiting = factory.store
      .listTasks(PROJECT)
      .filter(task => task.state === TaskState.Waiting);
    if (!waiting.length) break;
    for (const task of waiting) {
      log(`  (auto-approve ${task.id}: ${task.gate ?? 'gate'})`);
      factory.orchestrator.decide(task.id, {
        kind: HumanDecisionKind.Approve,
        comment: 'auto-approved by validate',
      });
    }
  }
  factory.orchestrator.pause();
}

const started = Date.now();
await runBacklog();

const summary = factory.store
  .listTasks(PROJECT)
  .filter(isValidated)
  .map(task => {
    const checks = validationLog.checks.get(task.id)?.checks ?? [];
    const failed = checks.filter(check => check.blocking && check.outcome === GateOutcome.Fail);
    return {
      task: task.id,
      title: task.title,
      state: task.state,
      attempt: task.attempt,
      handback: task.blockedReason?.startsWith(HANDBACK) ? task.blockedReason : null,
      blockedReason: task.blockedReason,
      failedGates: failed.map(check => check.gate),
      checks,
    };
  });
type SummaryRow = (typeof summary)[number];
const failing = summary.filter(
  row => row.failedGates.length > 0 || OPEN_DEFECTS.test(row.blockedReason ?? '')
);
const result = {
  frontendRoot: roots[AgentRole.FrontendAgent] ?? null,
  backendRoot: roots[AgentRole.BackendAgent] ?? null,
  qaRoot: roots[AgentRole.QaAgent] ?? null,
  validatedAt: new Date().toISOString(),
  durationMs: Date.now() - started,
  passed: failing.length === 0,
  tasks: summary,
};

const reportPath = values.report
  ? resolve(values.report)
  : join(FACTORY_ROOT, 'reports', `validation-${result.validatedAt.replace(/[:.]/g, '-')}.json`);
mkdirSync(resolve(reportPath, '..'), { recursive: true });
writeFileSync(reportPath, `${JSON.stringify(result, null, JSON_INDENT)}\n`);

/** The mark of one gate of a task; blank when its role has no such gate. */
const markGate = (row: SummaryRow, gate: string): string => {
  const check = row.checks.find(candidate => candidate.gate === gate);
  return check ? markOf(check.outcome) : ' ';
};

/** Why a row stopped, when it handed back or left defects open. */
const noteRow = (row: SummaryRow): string => {
  if (row.handback) return `  ${row.handback}`;
  return OPEN_DEFECTS.test(row.blockedReason ?? '') ? `  ${row.blockedReason}` : '';
};

function printTable(): void {
  const gates = [...new Set(summary.flatMap(row => row.checks.map(check => check.gate)))];
  const header = gates.map(gate => gate.slice(0, TABLE_COLUMN - 1).padEnd(TABLE_COLUMN)).join('');
  log(`\n${'task'.padEnd(TASK_COLUMN)}${'state'.padEnd(TABLE_COLUMN)}${header}`);
  for (const row of summary) {
    const cells = gates.map(gate => markGate(row, gate).padEnd(TABLE_COLUMN)).join('');
    log(`${row.task.padEnd(TASK_COLUMN)}${row.state.padEnd(TABLE_COLUMN)}${cells}${noteRow(row)}`);
  }
  const failures = failing.map(row => `${row.task} [${row.failedGates.join(', ')}]`).join('; ');
  log(
    `\n${failing.length ? `✗ ${failing.length} task(s) fail blocking gates: ${failures}` : '✓ all validated tasks pass every blocking gate'}`
  );
  log(`report: ${relative(process.cwd(), reportPath)} (${formatSeconds(result.durationMs)} s)`);
}

if (values.json) process.stdout.write(`${JSON.stringify(result, null, JSON_INDENT)}\n`);
else printTable();
process.exit(failing.length ? 1 : 0);
