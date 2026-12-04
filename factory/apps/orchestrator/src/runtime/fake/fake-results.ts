// The structured results the fake agent returns: what a finished, handed-back, asking or failed
// run reports, and QA's verdict per acceptance criterion.
import { AgentRole } from '../../../../../packages/contracts/src/index.ts';
import { AcCoverage, AgentStatus, VerificationOutcome } from '../agent-values.ts';
import type {
  AcTraceEntry,
  AgentResult,
  AgentRunRequest,
  Defect,
  VerifiedCriterion,
} from '../provider.ts';
import type { FakeScenario } from './fake-scenario.ts';

type RunRequest = Pick<AgentRunRequest, 'task' | 'runId'>;
type Criterion = AgentRunRequest['task']['acceptanceCriteria'][number];
type VerifiedTask = AgentRunRequest['related'][number];

const TEST_FILE = /\.(spec|test)\.ts$/;
const DEFERRED_REASON = 'no way to create the user yet';

/** A result with nothing in it yet: the run's ids, its status and summary. */
export function buildEmptyResult(
  request: RunRequest,
  status: AgentStatus,
  summary: string
): AgentResult {
  return {
    taskId: request.task.id,
    runId: request.runId,
    status,
    summary,
    changedFiles: [],
    acTrace: [],
    selfCheck: [],
  };
}

/** Where the agent says each criterion is implemented and tested. */
export function traceCriteria(
  request: Pick<AgentRunRequest, 'task'>,
  scenario: FakeScenario
): AcTraceEntry[] {
  return request.task.acceptanceCriteria.map(ac => {
    const trace = scenario.trace?.[ac.id];
    return {
      acId: ac.id,
      status: trace ? (trace.status ?? AcCoverage.Covered) : AcCoverage.NotCovered,
      code: trace?.code ?? [],
      tests: trace?.tests ?? [],
    };
  });
}

/** Every criterion uncovered: the agent stopped before the work (a handback). */
export const traceNothing = (request: Pick<AgentRunRequest, 'task'>): AcTraceEntry[] =>
  request.task.acceptanceCriteria.map(ac => ({
    acId: ac.id,
    status: AcCoverage.NotCovered,
    code: [],
    tests: [],
  }));

/** Fields of a scenario the agent reports as they are. */
const REPORTED_FIELDS = [
  'artifacts',
  'specification',
  'contract',
  'dataModel',
  'backlog',
  'brand',
  'screens',
  'screenDesign',
  'checkDefects',
  'endpoints',
  'migrations',
] as const satisfies readonly (keyof FakeScenario & keyof AgentResult)[];

/** The artifacts and questions of the scenario, as fields of the result. */
export function copyArtifacts(scenario: FakeScenario): Partial<AgentResult> {
  const reported = REPORTED_FIELDS.filter(field => scenario[field] !== undefined).map(field => [
    field,
    scenario[field],
  ]);
  // Questions the agent only mentions (it does not stop for them) go with the result.
  const mentioned = scenario.questions && !scenario.asks ? [['questions', scenario.questions]] : [];
  return Object.fromEntries([...reported, ...mentioned]) as Partial<AgentResult>;
}

export function describeWork(
  request: Pick<AgentRunRequest, 'role' | 'related' | 'task'>,
  scenario: FakeScenario
): string {
  if (request.role === AgentRole.QaAgent)
    return `Verified ${request.related.map(task => task.id).join(', ')}`;
  const { specification, contract, backlog } = scenario;
  const parts = [
    ...(specification ? [`specified ${specification.useCases.length} use case(s)`] : []),
    ...(contract
      ? [`ApiContract ${contract.version} with ${contract.operations.length} operation(s)`]
      : []),
    ...(backlog
      ? [`proposed ${backlog.length} backlog task(s): ${backlog.map(item => item.id).join(', ')}`]
      : []),
  ];
  if (parts.length) return parts.join('; ').replace(/^./, first => first.toUpperCase());
  return `Implemented ${request.task.title}`;
}

/** QA's verdict on one criterion: deferred to the task that makes it verifiable, failed where a defect points, else passed. */
class CriterionVerdicts {
  private readonly scenario: FakeScenario;
  private readonly defects: readonly Defect[];
  /** Test files of the scenario, for tasks it names no tests for. */
  private readonly fallback: readonly string[];

  constructor(scenario: FakeScenario, defects: readonly Defect[]) {
    this.scenario = scenario;
    this.defects = defects;
    this.fallback = scenario.files.map(file => file.path).filter(path => TEST_FILE.test(path));
  }

  judge(task: VerifiedTask, ac: Criterion): VerifiedCriterion {
    const until = this.scenario.deferUntil?.[`${task.id} ${ac.id}`];
    if (until)
      return {
        taskId: task.id,
        acId: ac.id,
        tests: [],
        outcome: VerificationOutcome.Deferred,
        until,
        reason: DEFERRED_REASON,
      };
    const failed = this.defects.some(defect => defect.taskId === task.id && defect.acId === ac.id);
    return {
      taskId: task.id,
      acId: ac.id,
      tests: [...(this.scenario.qaTests?.[task.id] ?? this.fallback)],
      outcome: failed ? VerificationOutcome.Failed : VerificationOutcome.Passed,
    };
  }
}

/** QA result parts: every AC of every verified task, failed where this attempt's defects point. */
export function judgeVerifiedTasks(
  scenario: FakeScenario,
  related: readonly VerifiedTask[],
  attempt: number
): { verified: VerifiedCriterion[]; defects: Defect[] } {
  const defects = [...(scenario.defectsByAttempt?.[attempt] ?? [])];
  const verdicts = new CriterionVerdicts(scenario, defects);
  const verified = related.flatMap(task =>
    task.acceptanceCriteria.map(ac => verdicts.judge(task, ac))
  );
  return { verified, defects };
}

/** Where a person's task lives in its layer: one code file and one test. */
const MANUAL_FILES: Readonly<
  Partial<Record<AgentRole, (name: string) => readonly [string, string]>>
> = {
  [AgentRole.BackendAgent]: name => [
    `backend/src/features/${name}/${name}.ts`,
    `backend/test/features/${name}.test.ts`,
  ],
  [AgentRole.QaAgent]: name => [`qa/api/${name}.spec.ts`, `qa/api/${name}.spec.ts`],
};
const buildFrontendFiles = (name: string): readonly [string, string] => [
  `frontend/src/app/feature/${name}/${name}.ts`,
  `frontend/src/app/feature/${name}/${name}.spec.ts`,
];

/** A task a person added in the demo: one file and one test in its layer, every criterion traced. */
export function buildManualScenario(task: AgentRunRequest['task']): FakeScenario {
  const name = task.id.toLowerCase();
  const [code, test] = (MANUAL_FILES[task.role] ?? buildFrontendFiles)(name);
  return {
    files: [{ path: code }, ...(test !== code ? [{ path: test }] : [])],
    trace: Object.fromEntries(
      task.acceptanceCriteria.map(ac => [ac.id, { code: [code], tests: [test] }])
    ),
  };
}
