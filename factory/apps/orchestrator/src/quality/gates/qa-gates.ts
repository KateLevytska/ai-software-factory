// QA gates: verification-trace (every AC of every verified task is verified, deferred or proven
// internally, with existing tests of the QA stack) and defect-evidence (QA-DEF-01: every defect
// points at a failing test of a verified task, and every failing test is reported).
import { VerificationOutcome } from '../../runtime/agent-values.ts';
import type { Task } from '../../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../../runtime/provider.ts';
import { failGate, judgeProblems, type GateVerdict } from './verdict.ts';
import { TraceCheck, type TraceFiles } from './trace-check.ts';

type VerifiedTask = Pick<Task, 'id' | 'acceptanceCriteria'>;
type Criterion = Task['acceptanceCriteria'][number];
type Verification = NonNullable<AgentResult['verified']>[number];
type Defect = NonNullable<AgentResult['defects']>[number];

export interface FailingTest {
  readonly name: string;
  readonly message: string;
}

const QA_VERIFIED = 'qa';
/** test.skip / test.fixme / describe.skip / it.skip in a test file. */
const SKIPPED = /\b(test|it|describe)(\.describe)?\.(skip|fixme)\s*\(/;
/** The task a test title starts with: `B-02 …`. */
const TITLE_TASK = /^([A-Z]+-\d+)\b/;

const isBlank = (text: string | undefined): boolean => !text?.trim();
const buildCriterionKey = (taskId: string, acId: string): string => `${taskId} ${acId}`;

class VerificationTraceCheck extends TraceCheck {
  check(related: readonly VerifiedTask[], result: Pick<AgentResult, 'verified'>): GateVerdict {
    if (related.length === 0)
      return failGate('the QA task verifies no task (Task.verifies is empty)');
    const verified = result.verified ?? [];
    const known = new Set(
      related.flatMap(task => task.acceptanceCriteria.map(ac => buildCriterionKey(task.id, ac.id)))
    );
    for (const task of related) this.checkTask(task, verified);
    for (const entry of verified.filter(
      candidate => !known.has(buildCriterionKey(candidate.taskId, candidate.acId))
    ))
      this.report(`${buildCriterionKey(entry.taskId, entry.acId)}: not an AC of a verified task`);
    return this.judge(() => describeVerified(known.size, related.length, verified));
  }

  private checkTask(task: VerifiedTask, verified: readonly Verification[]): void {
    for (const ac of task.acceptanceCriteria) {
      const entry = verified.find(
        candidate => candidate.taskId === task.id && candidate.acId === ac.id
      );
      this.checkCriterion(task.id, ac, entry);
    }
  }

  private checkCriterion(taskId: string, ac: Criterion, entry: Verification | undefined): void {
    const label = buildCriterionKey(taskId, ac.id);
    if (!entry) this.report(`${label}: not verified`);
    else if (entry.outcome === VerificationOutcome.Deferred)
      this.checkDeferred(label, taskId, entry);
    else if (entry.outcome === VerificationOutcome.Internal) this.checkInternal(label, ac, entry);
    else this.checkTested(label, entry);
  }

  /** Verified later, together with the task that makes it verifiable (run-3, case 41). */
  private checkDeferred(label: string, taskId: string, entry: Verification): void {
    if (isBlank(entry.until))
      this.report(`${label}: deferred without the task it waits for (until)`);
    else if (entry.until === taskId) this.report(`${label}: deferred until itself`);
    if (isBlank(entry.reason)) this.report(`${label}: deferred without a reason`);
  }

  /** Not observable from outside: the verified task's own tests prove it (they passed its gates). */
  private checkInternal(label: string, ac: Criterion, entry: Verification): void {
    if (ac.verifiedBy === QA_VERIFIED)
      this.report(`${label}: marked verifiedBy qa, it needs a black-box test`);
    if (isBlank(entry.reason)) this.report(`${label}: internal without a reason`);
    for (const test of entry.tests.filter(path => this.isMissing(path)))
      this.report(`${label}: ${test} does not exist`);
  }

  private checkTested(label: string, entry: Verification): void {
    if (entry.tests.length === 0) this.report(`${label}: no test`);
    const existing = entry.tests.filter(test => this.checkTestFile(label, test));
    // A skipped test verifies nothing (run-3, case 44): such an AC is deferred, not covered.
    for (const test of existing.filter(path => SKIPPED.test(this.readText(path))))
      this.report(
        `${label}: ${test} skips tests; a skipped test verifies nothing — report the AC deferred until the task that makes it verifiable`
      );
  }
}

function describeVerified(total: number, tasks: number, verified: readonly Verification[]): string {
  const failed = verified.filter(entry => entry.outcome === VerificationOutcome.Failed).length;
  const deferred = verified.filter(entry => entry.outcome === VerificationOutcome.Deferred).length;
  const failing = failed ? `, ${failed} failing` : '';
  const waiting = deferred ? `, ${deferred} deferred` : '';
  return `${total} AC of ${tasks} task(s) verified${failing}${waiting}`;
}

/** Whether a reported defect names a failing test. */
export type TestMatch = (reported: string, failing: FailingTest) => boolean;

/** The failing tests of this run (null: the suites' reports are unknown) and how a defect names one. */
export interface DefectEvidence {
  readonly failing: readonly FailingTest[] | null;
  readonly matches?: TestMatch;
}

const hasSameName: TestMatch = (reported, test) => reported === test.name;

class DefectEvidenceCheck {
  private readonly problems: string[] = [];
  private readonly related: readonly VerifiedTask[];
  private readonly failing: readonly FailingTest[] | null;
  private readonly matches: TestMatch;

  constructor(related: readonly VerifiedTask[], evidence: DefectEvidence) {
    this.related = related;
    this.failing = evidence.failing;
    this.matches = evidence.matches ?? hasSameName;
  }

  check(result: Pick<AgentResult, 'defects' | 'verified'>): GateVerdict {
    const defects = result.defects ?? [];
    for (const defect of defects) this.checkDefect(defect, result.verified ?? []);
    const unreported = (this.failing ?? []).filter(
      test => !defects.some(defect => this.matches(defect.test, test))
    );
    // The suite also runs the tests of tasks verified earlier (regression): those belong to that task's verification.
    const others = unreported.filter(test => this.isForeign(test.name));
    for (const test of unreported.filter(candidate => !this.isForeign(candidate.name)))
      this.problems.push(
        `unreported failure: ${test.name}${test.message ? ` (${test.message})` : ''}`
      );
    return judgeProblems(this.problems, () => describeDefects(defects, others.length));
  }

  private checkDefect(defect: Defect, verified: readonly Verification[]): void {
    const task = this.related.find(candidate => candidate.id === defect.taskId);
    if (!task) this.problems.push(`${defect.id}: ${defect.taskId} is not a verified task`);
    else if (defect.acId && !task.acceptanceCriteria.some(ac => ac.id === defect.acId))
      this.problems.push(`${defect.id}: ${defect.taskId} has no ${defect.acId}`);
    if (this.failing && !this.failing.some(test => this.matches(defect.test, test)))
      this.problems.push(`${defect.id}: test "${defect.test}" did not fail in this run`);
    if (defect.acId && !isMarkedFailed(defect, verified))
      this.problems.push(
        `${defect.id}: ${defect.taskId} ${defect.acId} is not marked failed in verified`
      );
  }

  /** A failing test whose title names a task this QA run does not verify. */
  private isForeign(name: string): boolean {
    const taskId = TITLE_TASK.exec(name.trim())?.[1];
    return taskId !== undefined && !this.related.some(task => task.id === taskId);
  }
}

const isMarkedFailed = (defect: Defect, verified: readonly Verification[]): boolean =>
  verified.some(
    entry =>
      entry.taskId === defect.taskId &&
      entry.acId === defect.acId &&
      entry.outcome === VerificationOutcome.Failed
  );

function describeDefects(defects: readonly Defect[], others: number): string {
  const note = others
    ? `; ${others} failing test(s) of other tasks left to their own verification`
    : '';
  if (defects.length === 0) return `no defects${note}`;
  const where = defects
    .map(defect => (defect.acId ? `${defect.taskId} ${defect.acId}` : defect.taskId))
    .join(', ');
  return `${defects.length} defect(s) with evidence: ${where}${note}`;
}

/** Every AC of every verified task is in `verified`, with existing test files of the QA stack. */
export function checkVerificationTrace(
  related: readonly VerifiedTask[],
  result: Pick<AgentResult, 'verified'>,
  files?: TraceFiles
): GateVerdict {
  return new VerificationTraceCheck(files).check(related, result);
}

/**
 * Defects must be evidence-based (QA-DEF-01): each one belongs to a verified
 * task (and one of its AC), and — when the suites' reports are known — every
 * failing test is reported and every reported defect points at a failing test.
 */
export function checkDefectEvidence(
  related: readonly VerifiedTask[],
  result: Pick<AgentResult, 'defects' | 'verified'>,
  evidence: DefectEvidence
): GateVerdict {
  return new DefectEvidenceCheck(related, evidence).check(result);
}
