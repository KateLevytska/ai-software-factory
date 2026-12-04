// The checks after an agent's run (thesis 2.5.3: Q_auto): the role's gates, repaired environment
// failures, waivers a person granted, and the way on — review, testing, or straight to main.
import { TaskState, WaitingReason, type Task } from '../../../../packages/contracts/src/index.ts';
import type { QualityReport } from '../quality/quality-service.ts';
import { normalizeResult } from '../runtime/provider.ts';
import { OrchestratorPart, type EnvironmentResume, type StepRun } from './orchestrator-part.ts';
import {
  claimRepeatedFailures,
  describeFailures,
  findFailedOnEnvironment,
} from './quality-gates.ts';
import { findEnvironmentBlock, isBlockedOnReview } from './task-blocks.ts';
import { omitSkippedDefects } from './task-report.ts';
import { TransitionType, EnvironmentPhase } from '../domain/transition-input.ts';
import { findSecrets } from '../runtime/secret-scan.ts';

export class ValidationStep extends OrchestratorPart {
  /** What failed in the last validation of each task: a repeat with no change is not worth another attempt. */
  private readonly lastFailure = new Map<string, string>();

  /** Runs the role's gates on a run (Q_auto) and moves the task on by what they found. */
  async validateRun(task: Task, run: StepRun): Promise<void> {
    // Results stored before the Factory fixed their spelling are checked in the same form (case 14).
    const checked: StepRun = { ...run, result: normalizeResult(run.result) };
    // A merge of main left open by the agent (run-4, case 20): its markers are a failed check of their own.
    const markers = this.findConflictMarkers(checked) ?? this.findCommittedSecrets(checked);
    if (markers) {
      this.kernel.apply(
        this.kernel.requireTask(task.id),
        { type: TransitionType.QualityResult, passed: false, reason: markers },
        'quality'
      );
      return;
    }
    const { report, environment } = await this.runGates(task, checked);
    // A human may have stopped or corrected the task while the gates were running.
    const current = this.kernel.requireTask(task.id);
    if (current.state !== TaskState.Validating) return;
    if (environment) {
      this.kernel.apply(
        current,
        {
          type: TransitionType.EnvironmentFailed,
          phase: EnvironmentPhase.Checks,
          reason: environment,
        },
        'environment'
      );
      return;
    }
    const waived = this.applyWaivers(current, report, checked.runId);
    // Defects the person skipped do not reopen their task (run-4).
    const defects = omitSkippedDefects(waived.defects, id => this.store.findTask(id));
    if (waived.passed && defects.length) return this.parts.backlog.routeDefects(current, defects);
    if (!waived.passed) return this.handleFailure(current, { report: waived, run: checked });
    this.lastFailure.delete(task.id);
    await this.passChecks(current, { report: waived, run: checked });
  }

  /** Secrets in the files the task's branch changes, as a reason; null when there are none. */
  private findCommittedSecrets(run: StepRun): string | null {
    if (!run.workspace || !this.deps.worktrees) return null;
    const root = run.workspace.root;
    const found = findSecrets(root, this.deps.worktrees.listBranchFiles(root));
    return found.length
      ? `secrets in the change: ${found.join(', ')}. Remove them (a secret comes from the environment, DEF-SEC-05) and never commit one`
      : null;
  }

  /** Files of the run's worktree that still hold conflict markers, as a reason; null when there are none. */
  private findConflictMarkers(run: StepRun): string | null {
    const files =
      run.workspace && this.deps.worktrees
        ? this.deps.worktrees.findConflictMarkers(run.workspace.root)
        : [];
    return files.length
      ? `merge conflict markers left in ${files.join(', ')}: resolve them (keep both changes), then run the checks`
      : null;
  }

  /**
   * The gates; when the Factory's environment failed, not the code (run-3, case 9), it is repaired
   * and only the gates run again. What still fails on the environment is reported as such.
   */
  private async runGates(
    task: Task,
    run: StepRun
  ): Promise<{ report: QualityReport; environment: string | null }> {
    const report = await this.evaluate(task, run);
    const environment = findFailedOnEnvironment(report);
    if (!environment || !this.deps.environment || !this.isStillIn(task.id, TaskState.Validating))
      return { report, environment };
    const healed = await this.parts.gates.healEnvironment({ taskId: task.id, runId: run.runId });
    if (healed.problems.length)
      return { report, environment: `${environment} — ${healed.problems.join('; ')}` };
    const again = await this.evaluate(task, run);
    return { report: again, environment: findFailedOnEnvironment(again) };
  }

  private evaluate(task: Task, run: StepRun): Promise<QualityReport> {
    const request = {
      task,
      runId: run.runId,
      result: run.result,
      related: this.kernel.findRelatedTasks(task),
    };
    return this.parts.gates.evaluate(
      { role: task.role, request, signal: run.signal, workspace: run.workspace },
      this.parts.backlog.readUpstream()
    );
  }

  /** A waived finding is reported as such, so the log shows why the gate no longer blocks. */
  private applyWaivers(task: Task, report: QualityReport, runId: string): QualityReport {
    const waived = this.parts.gates.applyWaivers(task, report);
    const changed = waived.checks.filter((check, i) => check !== report.checks[i]);
    for (const check of changed)
      this.parts.gates.publishCheck({ task, runId }, { ...check, waived: true });
    return waived;
  }

  /**
   * Failed gates: when the agent says a check is wrong, or the same checks failed again with no
   * change (run-2, case 8), a person decides at once; otherwise the task goes back to its agent.
   */
  private handleFailure(
    task: Task,
    failed: { readonly report: QualityReport; readonly run: StepRun }
  ): void {
    const { report, run } = failed;
    const signature = describeFailures(report);
    const repeated =
      this.lastFailure.get(task.id) === signature &&
      !this.parts.gates.hasChanged(run.runId, run.result);
    this.lastFailure.set(task.id, signature);
    const reported = run.result.checkDefects?.length ? run.result.checkDefects : null;
    const claims = reported ?? (repeated ? claimRepeatedFailures(report) : []);
    const questions = this.parts.gates.buildWaiverQuestions(report, claims);
    const reason = report.reason ?? undefined;
    if (questions.length) {
      const asking: Task = { ...task, waitingFor: WaitingReason.Waiver, questions };
      this.store.saveTask(asking);
      this.kernel.apply(
        asking,
        { type: TransitionType.QualityResult, passed: false, waiver: true, reason },
        'quality'
      );
      return;
    }
    const next = this.kernel.apply(
      task,
      { type: TransitionType.QualityResult, passed: false, reason },
      'quality'
    );
    if (next.state === TaskState.Rework) this.store.saveFeedback(next.id, report.reason);
  }

  /** The mockups read everywhere; one that does not is a rework of the designer, as a failed gate is. */
  private async passMockups(task: Task, run: StepRun): Promise<boolean> {
    const faint = await this.parts.design.auditMockups(task, run);
    if (!faint.length) return true;
    const reason = `mockup contrast: a text of the mockups reads too faint on what it lies on (DEF-A11Y-01)\n${faint.join('\n')}`;
    const next = this.kernel.apply(
      task,
      { type: TransitionType.QualityResult, passed: false, reason },
      'quality: mockups'
    );
    if (next.state === TaskState.Rework) this.store.saveFeedback(next.id, reason);
    return false;
  }

  /** Passed gates: the pull request, then review, or a merge and testing or DONE. */
  private async passChecks(
    task: Task,
    passed: { readonly report: QualityReport; readonly run: StepRun }
  ): Promise<void> {
    const { run } = passed;
    await this.parts.integration.publishPullRequest(task, run.runId, passed.report.checks);
    const review = this.parts.reviews.isNeeded(task);
    if (!review) {
      const merged = await this.parts.merges.mergeWork(task, run);
      if (!merged.ok) {
        this.parts.merges.failMerge(task, merged, run.runId);
        return;
      }
    }
    const testing = this.parts.testing.isNeeded(task);
    // Work that waits for the owner's approval next: a screen design is photographed before she
    // looks at it (run-7), and a mockup with a text too faint goes back to the designer first.
    if (task.gate && !review && !testing && !(await this.passMockups(task, run))) return;
    const next = this.kernel.apply(
      task,
      { type: TransitionType.QualityResult, passed: true, review, testing },
      'quality'
    );
    // Paused: the next agent does not start; the task waits in its state and goes on at Start (run-6).
    if (!this.parts.scheduler.isRunning) return;
    if (next.state === TaskState.Review) await this.parts.reviews.reviewTask(next, run);
    if (next.state === TaskState.ReadyToTest) await this.parts.testing.testTask(next, run);
  }

  /**
   * On start (after the person restarted the Factory, e.g. on another Node): tasks stopped
   * on the environment continue by themselves once the environment works (run-3, case 13),
   * and an invalid review is simply reviewed again (case 15).
   */
  async resumeBlockedTasks(): Promise<void> {
    const blocked = this.store
      .listTasks(this.deps.projectId)
      .filter(task => task.state === TaskState.Blocked);
    for (const task of blocked.filter(isBlockedOnReview)) this.retryReview(task);
    const onEnvironment = blocked.filter(task => findEnvironmentBlock(task));
    if (!onEnvironment.length) return;
    if ((await this.parts.gates.healEnvironment({ taskId: null, runId: null })).problems.length)
      return;
    for (const task of onEnvironment) this.resumeAfterEnvironment(task);
  }

  private retryReview(task: Task): void {
    const result = this.store.findLatestResult(task.id);
    if (result) this.pipeline.retryReview(task, result, 'review: retried on start');
  }

  private resumeAfterEnvironment(task: Task): void {
    const current = this.kernel.requireTask(task.id);
    const phase = findEnvironmentBlock(current);
    const result = this.store.findLatestResult(task.id);
    if (current.state === TaskState.Blocked && phase && result)
      this.continueAfterEnvironment(current, { phase, result, cause: 'environment: works again' });
  }

  /** The checks or QA again, once the environment works. */
  continueAfterEnvironment(task: Task, resumed: EnvironmentResume): Task {
    const updated = this.kernel.apply(
      task,
      { type: TransitionType.EnvironmentFixed, phase: resumed.phase },
      resumed.cause
    );
    if (resumed.phase !== EnvironmentPhase.Testing)
      void this.pipeline.continueValidation(updated, resumed.result);
    else void this.pipeline.continueTesting(updated, resumed.result.runId);
    return updated;
  }
}
