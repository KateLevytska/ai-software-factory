// The Agent lab's analytics (owner's request 21.11): every run of every experiment, and each
// agent's averages over them, to compare agents (and efforts) on the same work; also as CSV.
import {
  LabStepKind,
  LabVerdict,
  RunStatus,
  ShellActivity,
  type AgentAnalytics,
  type AgentRole,
  type LabExperiment,
  type LabStep,
  type RunAnalytics,
} from '../../../../packages/contracts/src/index.ts';

const PERCENT = 100;
const USD_PRECISION = 10_000;
const MS_PER_SECOND = 1000;

/** How a step ended for the comparison: its checks, and the review of its work (or its own verdict). */
export interface StepOutcome {
  readonly checked: boolean | null;
  readonly approved: boolean | null;
}

const isApproved = (step: LabStep): boolean | null =>
  step.verdict === null ? null : step.verdict === LabVerdict.Approved;

/** The first review after an execution, before the task was done again. */
function findReviewOf(steps: readonly LabStep[], execution: LabStep): LabStep | undefined {
  const later = steps.filter(step => step.index > execution.index);
  const nextExecution = later.find(step => step.kind === LabStepKind.Execute)?.index ?? Infinity;
  return later.find(step => step.kind === LabStepKind.Review && step.index < nextExecution);
}

function describeStep(step: LabStep, steps: readonly LabStep[]): StepOutcome {
  const checked = step.gates?.passed ?? null;
  if (step.kind === LabStepKind.Review) return { checked, approved: isApproved(step) };
  const review = findReviewOf(steps, step);
  return { checked, approved: review ? isApproved(review) : null };
}

/** Each step's outcome by its run id. */
export function describeStepOutcomes(
  experiments: readonly LabExperiment[]
): Map<string, StepOutcome> {
  return new Map(
    experiments.flatMap(experiment =>
      experiment.steps.map(step => [step.runId, describeStep(step, experiment.steps)] as const)
    )
  );
}

const average = (values: readonly number[]): number =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
const round = (value: number): number => Math.round(value);

/** Share of `true` among the known values, 0–100; null when none is known. */
function sharePercent(values: readonly (boolean | null)[]): number | null {
  const known = values.filter((value): value is boolean => value !== null);
  return known.length ? round((known.filter(Boolean).length / known.length) * PERCENT) : null;
}

const countInput = (run: RunAnalytics): number =>
  run.tokens.input + run.tokens.cacheRead + run.tokens.cacheWrite;
const countRepeated = (run: RunAnalytics): number =>
  run.repeatedReads.reduce((sum, read) => sum + read.times - 1, 0);

function summarizeAgent(
  role: AgentRole,
  measured: { readonly runs: readonly RunAnalytics[]; readonly outcomes: Map<string, StepOutcome> }
): AgentAnalytics {
  const { runs, outcomes } = measured;
  const ofRuns = (read: (run: RunAnalytics) => number): number => average(runs.map(read));
  const outcome = (run: RunAnalytics): StepOutcome | undefined => outcomes.get(run.runId);
  const total = runs.reduce((sum, run) => sum + run.costUsd, 0);
  return {
    role,
    runs: runs.length,
    succeeded: runs.filter(run => run.status === RunStatus.Succeeded).length,
    checksPassPercent: sharePercent(runs.map(run => outcome(run)?.checked ?? null)),
    approvalPercent: sharePercent(runs.map(run => outcome(run)?.approved ?? null)),
    avgCostUsd: Math.round(ofRuns(run => run.costUsd) * USD_PRECISION) / USD_PRECISION,
    avgDurationMs: round(ofRuns(run => run.durationMs)),
    avgTurns: round(ofRuns(run => run.turns)),
    avgInputTokens: round(ofRuns(countInput)),
    avgOutputTokens: round(ofRuns(run => run.tokens.output)),
    avgCacheHitPercent: round(ofRuns(run => run.cacheHitPercent)),
    avgToolCalls: round(ofRuns(run => run.toolCalls)),
    avgDenied: Math.round(ofRuns(run => run.toolDenied) * PERCENT) / PERCENT,
    avgRepeatedReads: Math.round(ofRuns(countRepeated) * PERCENT) / PERCENT,
    totalCostUsd: Math.round(total * USD_PRECISION) / USD_PRECISION,
  };
}

/** Each agent's averages over its runs in the lab, in the order agents first ran. */
export function buildAgentAnalytics(
  runs: readonly RunAnalytics[],
  outcomes: Map<string, StepOutcome>
): AgentAnalytics[] {
  const roles = [...new Set(runs.map(run => run.role))];
  return roles.map(role =>
    summarizeAgent(role, { runs: runs.filter(run => run.role === role), outcomes })
  );
}

/** The columns of the CSV, each with how a run fills it. */
const CSV_COLUMNS: readonly (readonly [string, (run: RunAnalytics) => unknown])[] = [
  ['run', run => run.runId],
  ['task', run => run.taskId],
  ['step', run => run.step],
  ['role', run => run.role],
  ['purpose', run => run.purpose],
  ['model', run => run.model],
  ['effort', run => run.effort],
  ['status', run => run.status],
  ['resumed', run => run.resumed],
  ['duration_s', run => run.durationMs / MS_PER_SECOND],
  ['checks_s', run => run.checksMs / MS_PER_SECOND],
  ['turns', run => run.turns],
  ['cost_usd', run => run.costUsd],
  ['input_tokens', run => run.tokens.input],
  ['output_tokens', run => run.tokens.output],
  ['cache_read_tokens', run => run.tokens.cacheRead],
  ['cache_write_tokens', run => run.tokens.cacheWrite],
  ['cache_hit_percent', run => run.cacheHitPercent],
  ['context_tokens', run => run.contextTokens],
  ['prompt_tokens', run => run.promptTokens],
  ['skills_loaded', run => run.skillsLoaded],
  ['tool_calls', run => run.toolCalls],
  ['tool_errors', run => run.toolErrors],
  ['tool_denied', run => run.toolDenied],
  ...Object.values(ShellActivity).map(
    activity => [`shell_${activity}`, (run: RunAnalytics) => run.shell[activity]] as const
  ),
  ['files_read', run => run.filesRead],
  ['repeated_reads', countRepeated],
  ['files_changed', run => run.filesChanged],
  ['insertions', run => run.insertions],
  ['deletions', run => run.deletions],
  ['checks_total', run => run.checksTotal],
  ['checks_failed', run => run.checksFailed.join('; ')],
];

const QUOTED = /[",\n]/;

function formatCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return QUOTED.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Every run of the lab, one CSV row each (for a spreadsheet or the thesis). */
export function formatAnalyticsCsv(runs: readonly RunAnalytics[]): string {
  const header = CSV_COLUMNS.map(([name]) => name).join(',');
  const rows = runs.map(run => CSV_COLUMNS.map(([, read]) => formatCell(read(run))).join(','));
  return [header, ...rows].join('\n') + '\n';
}
