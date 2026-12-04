// The review and QA report of a task as a person sees it (run-4): every finding with where it stands
// — open, fixed (24.11: a later round does not report it again), skipped, or left at done. A skipped
// finding is not sent back to the executor and does not send the task back when reported again.
import {
  ReportSource,
  ReportStatus,
  TaskState,
  type BugReport,
  type ReportItem,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { removeTags } from '../quality/junit.ts';
import { buildFindingId, REPORT_ID_SEPARATOR } from '../quality/consistency/review-gates.ts';
import { FindingSeverity, ReviewVerdict } from '../runtime/agent-values.ts';
import type { AgentResult, Defect, ReviewFinding } from '../runtime/provider.ts';
import type { FactoryStore } from '../store/database.ts';

const SKIPPABLE_SOURCES: readonly string[] = Object.values(ReportSource);

export { buildFindingId };

/** A defect keeps its id across QA runs: its test, without tags. */
export const buildDefectId = (defect: Pick<Defect, 'test'>): string =>
  [ReportSource.Qa, removeTags(defect.test)].join(REPORT_ID_SEPARATOR);

/** An id a person may skip: one this report builds. */
export const isReportItemId = (id: string): boolean =>
  SKIPPABLE_SOURCES.includes(id.split(REPORT_ID_SEPARATOR)[0] ?? '');

const isSkipped = (task: Pick<Task, 'skippedFindings'>, id: string): boolean =>
  (task.skippedFindings ?? []).includes(id);

const isSerious = (finding: ReviewFinding): boolean => finding.severity !== FindingSeverity.Minor;

/** A review without the findings the person skipped: it approves once nothing serious is left. */
export function omitSkippedFindings(
  task: Pick<Task, 'skippedFindings'>,
  result: AgentResult
): AgentResult {
  const review = result.review;
  if (!review) return result;
  const findings = review.findings.filter(finding => !isSkipped(task, buildFindingId(finding)));
  const verdict = findings.some(isSerious) ? review.verdict : ReviewVerdict.Approve;
  return { ...result, review: { ...review, findings, verdict } };
}

/** The defects whose owning task the person has not told to skip them. */
export const omitSkippedDefects = (
  defects: readonly Defect[],
  findTask: (taskId: string) => Pick<Task, 'skippedFindings'> | undefined
): Defect[] =>
  defects.filter(defect => !isSkipped(findTask(defect.taskId) ?? {}, buildDefectId(defect)));

type Finding = Omit<ReportItem, 'status' | 'skipped'>;

/** A design review's run: `R-F-02-2-design`, `R-F-02-2-design-2`. */
const DESIGN_RUN = /-design(?:-\d+)?$/;
export const isDesignReview = (result: AgentResult): boolean => DESIGN_RUN.test(result.runId);

function describeFindings(result: AgentResult): Finding[] {
  return (result.review?.findings ?? []).map(finding => ({
    id: buildFindingId(finding),
    source: isDesignReview(result) ? ReportSource.Design : ReportSource.Review,
    runId: result.runId,
    severity: finding.severity,
    rule: finding.rule,
    file: finding.file,
    line: finding.line ?? null,
    acId: finding.acId ?? null,
    text: finding.message,
  }));
}

function describeDefects(task: Task, result: AgentResult): Finding[] {
  return (result.defects ?? [])
    .filter(defect => defect.taskId === task.id)
    .map(defect => ({
      id: buildDefectId(defect),
      source: ReportSource.Qa,
      runId: result.runId,
      severity: null,
      rule: defect.ruleId ?? null,
      file: null,
      line: null,
      acId: defect.acId ?? null,
      text: `${defect.title}: expected ${defect.expected}, got ${defect.actual}`,
    }));
}

/** The number of a task's run: R-B-08-2-review → 2 (its review shares the run's number). */
const readRunNumber = (task: Pick<Task, 'id'>, runId: string): number =>
  Number.parseInt(runId.slice(`R-${task.id}-`.length), 10) || 0;

/** What the executor fixed in its runs after a round: those items wait for the next round as fixed. */
function listFixedAfter(task: Task, own: readonly AgentResult[], round: AgentResult | undefined) {
  const after = round ? readRunNumber(task, round.runId) : 0;
  return new Set(
    own
      .filter(result => readRunNumber(task, result.runId) > after)
      .flatMap(result => result.fixed ?? [])
  );
}

/**
 * The findings of a series of rounds (reviews, QA runs), each once with its newest wording: the
 * latest round's are open until the executor fixes them; an earlier one the latest round does not
 * report again is fixed (24.11). Skipped and, once the task is done, still-open ones say so.
 */
function describeSeries(
  task: Task,
  series: {
    readonly rounds: readonly AgentResult[];
    readonly own: readonly AgentResult[];
    readonly describe: (result: AgentResult) => Finding[];
  }
): ReportItem[] {
  const { rounds, own, describe } = series;
  const latest = rounds.at(-1);
  const current = latest ? describe(latest) : [];
  const reported = new Set(current.map(item => item.id));
  const fixedSince = listFixedAfter(task, own, latest);
  const earlier = rounds
    .slice(0, -1)
    .flatMap(describe)
    .filter(item => !reported.has(item.id));
  const describeStatus = (item: Finding, isCurrent: boolean): ReportStatus => {
    if (isSkipped(task, item.id)) return ReportStatus.Skipped;
    if (!isCurrent || fixedSince.has(item.id)) return ReportStatus.Fixed;
    return task.state === TaskState.Done ? ReportStatus.Left : ReportStatus.Open;
  };
  const withStatus = (item: Finding, isCurrent: boolean): ReportItem => {
    const status = describeStatus(item, isCurrent);
    return { ...item, status, skipped: status === ReportStatus.Skipped };
  };
  return [
    ...current.map(item => withStatus(item, true)),
    ...[...new Map(earlier.map(item => [item.id, item])).values()].map(item =>
      withStatus(item, false)
    ),
  ];
}

/**
 * What the person sees: every finding of the reviews of the work, of its QA runs and of the review
 * of its QA tests, each with where it stands (open, fixed, skipped, left at done).
 */
export function buildTaskReport(
  task: Task,
  results: {
    readonly reviews: readonly AgentResult[];
    /** The designer's reviews of the built screens: a series of their own, beside the code's. */
    readonly designReviews?: readonly AgentResult[];
    readonly qaReviews: readonly AgentResult[];
    readonly qaRuns: readonly AgentResult[];
    readonly own?: readonly AgentResult[];
  }
): ReportItem[] {
  const own = results.own ?? [];
  const defectsOf = (result: AgentResult) => describeDefects(task, result);
  return [
    ...describeSeries(task, { rounds: results.reviews, own, describe: describeFindings }),
    ...describeSeries(task, {
      rounds: results.designReviews ?? [],
      own,
      describe: describeFindings,
    }),
    ...describeSeries(task, { rounds: results.qaRuns, own, describe: defectsOf }),
    ...describeSeries(task, { rounds: results.qaReviews, own, describe: describeFindings }),
  ];
}

/** One defect as its bug report: the details of its latest report and the runs that made it. */
const describeBug = (
  defect: Defect,
  known: {
    readonly id: string;
    readonly reportedIn: readonly string[];
    readonly status?: ReportStatus;
  }
): BugReport => ({
  id: known.id,
  runId: known.reportedIn.at(-1) ?? '',
  reportedIn: known.reportedIn,
  status: known.status ?? ReportStatus.Open,
  title: defect.title,
  test: removeTags(defect.test),
  steps: defect.steps ?? [],
  expected: defect.expected,
  actual: defect.actual,
  acId: defect.acId ?? null,
  ruleId: defect.ruleId ?? null,
});

/** Every defect QA reported on the task in any run, with its details and where it stands. */
export function buildBugReports(
  task: Task,
  qaRuns: readonly AgentResult[],
  own: readonly AgentResult[] = []
): BugReport[] {
  const series = {
    rounds: qaRuns,
    own,
    describe: (result: AgentResult) => describeDefects(task, result),
  };
  const statuses = new Map(describeSeries(task, series).map(item => [item.id, item.status]));
  const reports = new Map<string, BugReport>();
  for (const result of qaRuns)
    for (const defect of (result.defects ?? []).filter(entry => entry.taskId === task.id)) {
      const id = buildDefectId(defect);
      const reportedIn = [...(reports.get(id)?.reportedIn ?? []), result.runId];
      reports.set(id, describeBug(defect, { id, reportedIn, status: statuses.get(id) }));
    }
  return [...reports.values()].reverse();
}

/** The report of a task from the stored results of its reviews and QA runs. */
export const readTaskReport = (
  task: Task,
  store: Pick<FactoryStore, 'listReviews' | 'listQaResults' | 'listResults'>
): ReportItem[] => {
  const reviews = store.listReviews(task.id, false);
  return buildTaskReport(task, {
    reviews: reviews.filter(result => !isDesignReview(result)),
    designReviews: reviews.filter(isDesignReview),
    qaReviews: store.listReviews(task.id, true),
    qaRuns: store.listQaResults(task.id),
    own: store.listResults(task.id),
  });
};

/** The rule ids the reviews and QA of a task cite (the documentation links them, 24.11). */
export const listCitedRules = (
  task: Task,
  store: Pick<FactoryStore, 'listReviews' | 'listQaResults'>
): Set<string> =>
  new Set(
    [
      ...store.listReviews(task.id, false),
      ...store.listReviews(task.id, true),
      ...store.listQaResults(task.id),
    ].flatMap(result => [
      ...(result.review?.findings ?? []).map(finding => finding.rule),
      ...(result.defects ?? []).flatMap(defect => (defect.ruleId ? [defect.ruleId] : [])),
    ])
  );

/** The bug reports of a task from its stored QA runs. */
export const readBugReports = (
  task: Task,
  store: Pick<FactoryStore, 'listQaResults' | 'listResults'>
): BugReport[] => buildBugReports(task, store.listQaResults(task.id), store.listResults(task.id));

/** The note the executor reads with its feedback: what not to change. */
/**
 * The QA defects a person skipped, for QA: the product is right there, so its test changes to the
 * agreed behaviour instead of failing on it in every run after (run-6, F-01 AC-4).
 */
export function describeSkippedDefects(items: readonly ReportItem[]): string | null {
  const defects = items.filter(item => item.source === ReportSource.Qa);
  if (!defects.length) return null;
  return [
    'Not defects, by the product owner: the product behaves as agreed there. Change these tests to',
    'assert the agreed behaviour (the owner comment and the Factory defaults say which); never report',
    'them again.',
    ...defects.map(item => `- ${item.text}`),
  ].join(' ');
}

export function describeSkipped(items: readonly ReportItem[]): string {
  const lines = items.map(item =>
    `- ${[item.rule, item.file].filter(Boolean).join(' ')} ${item.text}`.trim()
  );
  return [
    'Skipped by the product owner: do not change the code for these, they are not reported again.',
    ...lines,
  ].join('\n');
}
