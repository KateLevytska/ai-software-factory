import { LabBase, LabStepKind, RunStatus } from '@contracts';
import type { LabExperimentView, LabStep, Run, RunAnalytics, TokenUsage } from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { USD_DECIMALS } from '@shared/models/units.constants';
import { formatDuration } from '@shared/utils/format-duration.util';
import { BASE_TEXT, STEP_KIND_TEXT, VERDICT_TEXT } from '../models/lab.constants';
import type { LabDraftView, LabExperimentCard, LabStepRow } from '../models/lab.model';

const TOKENS = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const NO_VALUE = '—';

const formatUsd = (value: number): string => `$${value.toFixed(USD_DECIMALS)}`;
/** Every token the agent read: fresh input and the cache. */
const countInput = (usage: TokenUsage): number => usage.input + usage.cacheRead + usage.cacheWrite;

/** How long a step took, or has taken so far. */
function measureStep(step: LabStep, now: number): number {
  const end = step.endedAt ? Date.parse(step.endedAt) : now;
  return end - Date.parse(step.startedAt);
}

/** `changes requested · 1 blocking, 2 major`; null for a step that was no review. */
function describeReview(step: LabStep): string | null {
  if (!step.verdict) return null;
  const findings = Object.entries(step.findings ?? {})
    .map(([severity, count]) => `${count} ${severity}`)
    .join(', ');
  const verdict = VERDICT_TEXT[step.verdict];
  return findings ? `${verdict} · ${findings}` : verdict;
}

function describeRun(
  run: Run | undefined
): Pick<LabStepRow, 'model' | 'turns' | 'tokens' | 'cost'> {
  if (!run) return { model: NO_VALUE, turns: 0, tokens: NO_VALUE, cost: formatUsd(0) };
  return {
    model: [run.model, run.effort].filter(Boolean).join(' · '),
    turns: run.turns,
    tokens: `${TOKENS.format(countInput(run.usage))} / ${TOKENS.format(run.usage.output)}`,
    cost: formatUsd(run.costUsd),
  };
}

interface Measured {
  readonly run?: Run;
  readonly analytics?: RunAnalytics;
  readonly experiment: LabExperimentView;
  readonly now: number;
}

function buildRow(step: LabStep, measured: Measured): LabStepRow {
  const { gates } = step;
  return {
    index: step.index,
    role: step.role,
    agent: AGENT_ROLE_PRESENTATION[step.role].label,
    does: STEP_KIND_TEXT[step.kind],
    status: step.status,
    running: step.status === RunStatus.Running,
    time: formatDuration(measureStep(step, measured.now)),
    ...describeRun(measured.run),
    checks: gates ? `${gates.total - gates.failed.length}/${gates.total}` : null,
    checksPassed: gates?.passed ?? null,
    failedChecks: gates?.failed.join(', ') ?? '',
    review: describeReview(step),
    summary: step.summary ?? '',
    feedback: step.feedback,
    runId: step.runId,
    promptEdited: step.promptEdited === true,
    analytics: measured.analytics ?? null,
    findings: measured.experiment.reports[step.runId] ?? null,
  };
}

/**
 * An experiment as its card shows it: a row per step with its analytics and review report, the
 * totals, the agents that can go next.
 */
export function buildLabCard(
  experiment: LabExperimentView,
  measured: { readonly analytics: readonly RunAnalytics[]; readonly now: number }
): LabExperimentCard {
  const { now } = measured;
  const runs = new Map(experiment.runs.map(run => [run.id, run]));
  const analytics = new Map(measured.analytics.map(item => [item.runId, item]));
  const rows = experiment.steps.map(step =>
    buildRow(step, {
      run: runs.get(step.runId),
      analytics: analytics.get(step.runId),
      experiment,
      now,
    })
  );
  const elapsed = experiment.steps.reduce((sum, step) => sum + measureStep(step, now), 0);
  return {
    id: experiment.id,
    title: experiment.task.title,
    sourceTaskId: experiment.sourceTaskId,
    branch: experiment.branch,
    running: experiment.running,
    rows,
    total: {
      time: formatDuration(elapsed),
      turns: experiment.runs.reduce((sum, run) => sum + run.turns, 0),
      cost: formatUsd(experiment.runs.reduce((sum, run) => sum + run.costUsd, 0)),
    },
    agents: experiment.eligible.map(role => ({ role, label: AGENT_ROLE_PRESENTATION[role].label })),
    hasVerification: experiment.steps.some(step => step.kind === LabStepKind.Verify),
    testMode: experiment.testMode,
    base: describeBase(experiment),
    draft: describeDraft(experiment),
  };
}

/** Where the experiment's code starts; experiments made before the choice ran on main. */
function describeBase(experiment: LabExperimentView): string {
  const base = experiment.base ?? { kind: LabBase.Main };
  const label = BASE_TEXT[base.kind];
  return base.experimentId ? `${label} ${base.experimentId}` : label;
}

function describeDraft(experiment: LabExperimentView): LabDraftView | null {
  const draft = experiment.draft;
  return draft
    ? { title: draft.title, role: draft.role, agent: AGENT_ROLE_PRESENTATION[draft.role].label }
    : null;
}
