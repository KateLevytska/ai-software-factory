// Q_agent (thesis 2.5.2, 2.5.3): a run that passed its gates is reviewed by its stack's reviewer
// before it is merged. The reviewer's own output passes its gates first: an invalid review can
// neither accept nor reject work.
import {
  AgentStatus,
  FindingOrigin,
  FindingSeverity,
  ReviewVerdict,
} from '../runtime/agent-values.ts';
import {
  AgentRole,
  TaskState,
  type Run,
  type Task,
  RunPurpose,
} from '../../../../packages/contracts/src/index.ts';
import { buildReviewFeedback } from '../quality/consistency-gates.ts';
import type { AgentResult, AgentRunRequest, Review } from '../runtime/provider.ts';
import type { TaskWorkspace } from '../runtime/worktrees.ts';
import { OrchestratorPart, type StepRun } from './orchestrator-part.ts';
import { TransitionType } from '../domain/transition-input.ts';
import { omitSkippedFindings } from './task-report.ts';
import { PROVIDER_LIMIT } from './orchestrator.constants.ts';
import type { DesignAudit } from '../runtime/provider.ts';
import { listDiffLines, parseUnifiedDiff } from '../runtime/unified-diff.ts';
import { DESIGN_FOLDERS } from './design-fixes.ts';

/** Reviews whose refused report is corrected once: QA's and the designer's. */
const CORRECTED_REVIEWS: ReadonlySet<RunPurpose | undefined> = new Set([
  RunPurpose.QaReview,
  RunPurpose.DesignReview,
]);

type ReviewSubject = NonNullable<AgentRunRequest['reviewOf']>;

/** What a review looks at: the work of a task (or of its QA run), within the task's run. */
export interface ReviewSpec {
  /** The task whose run goes on. */
  readonly task: Task;
  /** The task whose work is reviewed: the task itself, or its QA task. */
  readonly subject: Task;
  readonly related?: readonly Task[];
  /** Remaining QA-verification budget, including this QA run and its reviews. */
  readonly maxCostUsd?: number;
  readonly reviewed: AgentResult;
  readonly runId: string;
  readonly signal: AbortSignal;
  readonly workspace: TaskWorkspace | null;
  readonly purpose: Run['purpose'];
  /** Who reviews instead of the layer's reviewer: the designer for the screens (run-6). */
  readonly reviewer?: AgentRole;
  /** Design review: what the Factory measured on the running product. */
  readonly designAudit?: DesignAudit;
}

/** Run ids of design reviews: kept apart from the code review's rounds. */
const DESIGN_REVIEW_RUN = /-design(-\d+)?$/;
const isDesignReview = (result: AgentResult): boolean => DESIGN_REVIEW_RUN.test(result.runId);
/** The suffix of a review's run id: design reviews apart from code reviews. */
const describeRunMarker = (spec: ReviewSpec): string =>
  spec.purpose === RunPurpose.DesignReview ? 'design' : 'review';

/** The reviewer's verdict, or why there is none (its output was invalid). */
export interface ReviewOutcome {
  readonly approved: boolean;
  readonly reason?: string;
  readonly error?: string;
  /** A re-review whose serious findings all came with the rework or with main (case 40). */
  readonly followUp?: boolean;
  /** The review that asked for changes, without what the person skipped: whose each finding is. */
  readonly review?: Review;
}

/**
 * A re-review that only found what the rework or main brought in, or what a design review sees for
 * the first time: its round costs no rework.
 */
const BROUGHT_IN: ReadonlySet<FindingOrigin | undefined> = new Set([
  FindingOrigin.Rework,
  FindingOrigin.Main,
  FindingOrigin.Unseen,
]);

function isFollowUp(result: AgentResult, previous: ReviewSubject['previous'] | undefined): boolean {
  const serious = (result.review?.findings ?? []).filter(
    finding => finding.severity !== FindingSeverity.Minor
  );
  return (
    Boolean(previous) &&
    serious.length > 0 &&
    serious.every(finding => BROUGHT_IN.has(finding.origin))
  );
}

/** A review that asked for changes: its feedback, whether it is a follow-up, and its findings. */
const describeChangesAsked = (
  judged: AgentResult,
  previous: ReviewSubject['previous'] | undefined
): ReviewOutcome => ({
  approved: false,
  reason: buildReviewFeedback(judged),
  followUp: isFollowUp(judged, previous),
  ...(judged.review ? { review: judged.review } : {}),
});

export class ReviewStep extends OrchestratorPart {
  /** Q_agent: a run that passed the automatic gates is reviewed before DONE (thesis 2.5.2, 2.5.3). */
  isNeeded(task: Task): boolean {
    const wanted = task.review ?? this.deps.quality[task.role]?.review ?? false;
    return wanted && this.kernel.findReviewer(task.role) !== null;
  }

  /** Reviews a task's run, merges approved work and hands it to QA. */
  async reviewTask(task: Task, run: StepRun): Promise<void> {
    const verdict = await this.reviewRun({
      task,
      subject: task,
      reviewed: run.result,
      runId: run.runId,
      signal: run.signal,
      workspace: run.workspace,
      purpose: RunPurpose.Review,
    });
    const current = this.kernel.requireTask(task.id);
    if (!verdict || current.state !== TaskState.Review) return;
    if (verdict.error) {
      this.stopOnInvalidReview(current, verdict.error);
      return;
    }
    if (verdict.approved && !(await this.merge(current, run))) return;
    const next = this.applyVerdict(current, verdict);
    if (next.state === TaskState.Rework && verdict.reason)
      this.store.saveFeedback(next.id, verdict.reason);
    // Paused: QA does not start; READY_TO_TEST goes on at Start (resumeWaitingTests, run-6).
    if (next.state === TaskState.ReadyToTest && this.parts.scheduler.isRunning)
      await this.parts.testing.testTask(next, run);
  }

  /** An invalid review blocks the task; a provider limit waits for Start instead. */
  private stopOnInvalidReview(task: Task, error: string): void {
    if (PROVIDER_LIMIT.test(error)) {
      this.kernel.apply(
        task,
        { type: TransitionType.ReviewResult, approved: false, error, providerRefused: true },
        'environment'
      );
      this.parts.scheduler.pauseOnProviderLimit(error);
      return;
    }
    this.kernel.apply(
      task,
      { type: TransitionType.ReviewResult, approved: false, error },
      'review'
    );
  }

  /** δ for the reviewer's verdict; a follow-up round is recorded as such (case 40). */
  private applyVerdict(task: Task, verdict: ReviewOutcome): Task {
    const followUp = verdict.followUp === true;
    return this.kernel.apply(
      task,
      {
        type: TransitionType.ReviewResult,
        approved: verdict.approved,
        testing: this.parts.testing.isNeeded(task),
        ...(verdict.reason ? { reason: verdict.reason } : {}),
        ...(followUp ? { followUp } : {}),
      },
      followUp ? 'review: follow-up' : 'review'
    );
  }

  /** Merges approved work (its conflicts resolved first); what still fails sends the task back. */
  private async merge(task: Task, run: StepRun): Promise<boolean> {
    const merged = await this.parts.merges.mergeWork(task, run);
    if (merged.ok) return true;
    this.parts.merges.failMerge(task, merged, run.runId);
    return false;
  }

  /**
   * Runs the reviewer of a run that passed its gates. Returns the verdict for callers that
   * review a sub-run (QA tests); null when the task's run was cancelled meanwhile.
   */
  async reviewRun(spec: ReviewSpec): Promise<ReviewOutcome | null> {
    // A QA or design review whose report the gates refuse corrects it once (a screenshot named as
    // the file of a finding, run-11): the work is the same, only the report was wrong.
    const attempts = CORRECTED_REVIEWS.has(spec.purpose) ? 2 : 1;
    let feedback: string | undefined;
    let outcome: ReviewOutcome | null = null;
    for (let attempt = 0; attempt < attempts; attempt++) {
      outcome = await this.reviewOnce(spec, feedback);
      if (!outcome?.error || spec.signal.aborted) return outcome;
      if (PROVIDER_LIMIT.test(outcome.error)) return outcome;
      const spent = this.store
        .listRuns()
        .filter(run => run.id === spec.runId || run.id.startsWith(`${spec.runId}-review`))
        .reduce((sum, run) => sum + run.costUsd, 0);
      if (spent >= (spec.maxCostUsd ?? Infinity)) return outcome;
      feedback = `Your previous review report was invalid: ${outcome.error}. Correct the report for the same unchanged work; do not ask the executor to change code.`;
    }
    return outcome;
  }

  private async reviewOnce(spec: ReviewSpec, feedback?: string): Promise<ReviewOutcome | null> {
    const reviewer = spec.reviewer ?? this.kernel.findReviewer(spec.subject.role);
    if (!reviewer) return { approved: true };
    const reviewRunId = this.kernel.allocateRunId(`${spec.runId}-${describeRunMarker(spec)}`);
    const reviewOf = this.describeSubject(spec);
    const runtime = await this.runReviewer(spec, {
      reviewer,
      reviewRunId,
      reviewOf,
      ...(feedback ? { feedback } : {}),
    });
    if (spec.signal.aborted) return null;
    const checked = this.checkReviewerRuntime(runtime);
    if ('error' in checked) return { approved: false, error: checked.error };
    const { result } = checked;
    const { signal } = runtime;
    this.store.saveResult(result);
    const report = await this.parts.gates.evaluate(
      {
        role: reviewer,
        request: { task: spec.subject, runId: reviewRunId, result, reviewOf },
        signal,
        workspace: null,
      },
      this.parts.backlog.readUpstream()
    );
    if (!report.passed) return { approved: false, error: report.reason ?? 'review gates failed' };
    // What the person skipped neither comes back to the executor nor keeps the task in review (run-4).
    const judged = omitSkippedFindings(this.kernel.requireTask(spec.task.id), result);
    const approved = judged.review?.verdict === ReviewVerdict.Approve;
    this.commentVerdict(spec.task, { reviewer, reviewRunId, result: judged, approved });
    return approved ? { approved } : describeChangesAsked(judged, reviewOf.previous);
  }

  private checkReviewerRuntime(runtime: {
    result: AgentResult | null;
    failure: string | null;
  }): { result: AgentResult } | { error: string } {
    const { result, failure } = runtime;
    if (!result) return { error: failure ?? 'reviewer failed' };
    // A completed report is the reviewer's verdict, whatever its summary says (run-6: "401/403/429").
    const refusal =
      failure ?? (result.status !== AgentStatus.Completed ? (result.summary ?? '') : '');
    return refusal && PROVIDER_LIMIT.test(refusal) ? { error: refusal } : { result };
  }

  private async runReviewer(
    spec: ReviewSpec,
    who: {
      readonly reviewer: AgentRole;
      readonly reviewRunId: string;
      readonly reviewOf: ReviewSubject;
      readonly feedback?: string;
    }
  ): Promise<{ result: AgentResult | null; failure: string | null; signal: AbortSignal }> {
    const { task, subject, reviewed, workspace } = spec;
    const context = this.deps.contextBuilder.buildReview(
      { task: subject, reviewed, related: who.reviewOf.related },
      this.store.listCurrentArtifacts(),
      who.reviewer
    );
    return this.runAsSubRun(
      { taskId: task.id, runId: who.reviewRunId, signal: spec.signal },
      async controller => {
        const outcome = await this.parts.agentRuns.runAgent({
          task: subject,
          role: who.reviewer,
          runId: who.reviewRunId,
          context,
          controller,
          extra: {
            feedback: who.feedback ?? null,
            related: who.reviewOf.related ?? [],
            upstream: this.parts.backlog.readUpstream(),
            reviewOf: who.reviewOf,
            decisions: this.store.listDecisions(),
            ...(spec.designAudit ? { designAudit: spec.designAudit } : {}),
            ...(workspace ? { workspaceRoot: workspace.root } : {}),
          },
          workspace,
          purpose: spec.purpose,
        });
        return { ...outcome, signal: controller.signal };
      }
    );
  }

  /** A design review names the approved design's own files too: their defects go to the designer. */
  private listDesignFiles(spec: ReviewSpec): string[] {
    if (spec.purpose !== RunPurpose.DesignReview) return [];
    return this.deps.worktrees?.listMainFiles(DESIGN_FOLDERS) ?? [];
  }

  /** What the reviewer looks at: the work, every file the task changed, and the task a QA run verifies. */
  private describeSubject(spec: ReviewSpec): ReviewSubject {
    const { task, subject, reviewed, workspace } = spec;
    const branch =
      workspace && this.deps.worktrees ? this.deps.worktrees.listBranchFiles(workspace.root) : [];
    const earlier = this.store
      .listResults(subject.id)
      .flatMap(result => result.changedFiles.map(file => file.path));
    const files = [
      ...earlier,
      ...branch,
      ...reviewed.changedFiles.map(file => file.path),
      ...this.listDesignFiles(spec),
    ];
    const previous = this.findPreviousReview(spec);
    const related = spec.related ?? (subject !== task ? [task] : []);
    // One parse of the branch's diff: the reviewer reads its numbers, the gate checks against them.
    const diff =
      workspace && this.deps.worktrees
        ? parseUnifiedDiff(this.deps.worktrees.readBranchDiff(workspace.root))
        : null;
    return {
      task: subject,
      result: reviewed,
      files: [...new Set(files)],
      ...(diff ? { diff, lines: listDiffLines(diff) } : {}),
      ...(related.length ? { related } : {}),
      ...(previous ? { previous } : {}),
    };
  }

  /** The last review of the same work that asked for changes, if the work came back after it. */
  private findPreviousReview(spec: ReviewSpec): ReviewSubject['previous'] | null {
    const design = spec.purpose === RunPurpose.DesignReview;
    return selectPreviousReview(
      this.store
        .listReviews(spec.task.id, spec.purpose === RunPurpose.QaReview)
        .filter(result => isDesignReview(result) === design),
      runId => this.store.run(runId)?.revision ?? null
    );
  }

  /** The reviewer's verdict and findings as a comment on the pull request. */
  private commentVerdict(
    task: Task,
    review: {
      readonly reviewer: AgentRole;
      readonly reviewRunId: string;
      readonly result: AgentResult;
      readonly approved: boolean;
    }
  ): void {
    const found = review.result.review;
    if (!task.pr || !found) return;
    const verdict = review.approved ? 'approved ✅' : 'changes requested ❌';
    const lines = found.findings.map(
      finding => `- **${finding.severity}** \`${finding.rule}\` ${finding.file}: ${finding.message}`
    );
    const body = [
      `**Review by ${review.reviewer}** (${review.reviewRunId}): ${verdict}`,
      '',
      ...lines,
    ].join('\n');
    void this.parts.integration.commentOnPullRequest(task, body);
  }
}

/**
 * The newest of a task's reviews, when it asked for changes: what the re-review checks first. Its
 * revision is the head recorded when that reviewer started, after the executor committed.
 */
export function selectPreviousReview(
  reviews: readonly AgentResult[],
  readRevision: (runId: string) => string | null
): ReviewSubject['previous'] | null {
  const last = reviews.at(-1);
  if (!last?.review || last.review.verdict === ReviewVerdict.Approve) return null;
  return {
    runId: last.runId,
    revision: readRevision(last.runId),
    findings: last.review.findings,
  };
}
