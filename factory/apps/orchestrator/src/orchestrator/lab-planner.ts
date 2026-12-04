// What a step of an Agent lab experiment runs (owner's request, 21.11): the agent's run — its
// task, context, material, the person's prompt — and how its output is checked. Planning changes
// nothing, so the lab can show a step's prompt before it runs.
import { existsSync } from 'node:fs';
import {
  AgentRole,
  LabBase,
  LabStepKind,
  LabVerdict,
  RunPurpose,
  type LabExperiment,
  type LabStep,
  type LabStepRequest,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { buildReviewFeedback } from '../quality/consistency-gates.ts';
import type { AgentResult, AgentRunRequest } from '../runtime/provider.ts';
import type { TaskWorkspace } from '../runtime/worktrees.ts';
import type { AgentRunSpec } from './agent-runs.ts';
import { listStepsSinceExecution, readVerdict, reviewsQaTests } from './lab-rules.ts';
import { OrchestratorPart } from './orchestrator-part.ts';
import { selectPreviousReview } from './review-step.ts';
import { buildQaTask } from './testing-step.ts';
import { addContractMocks, readInTestMode, type PendingBackend } from './test-mode.ts';

/** What the frontend agent of an experiment apart from the run is told it waits for. */
const describeAbsentBackend = (task: Task): PendingBackend => ({
  id: 'backend',
  title: 'the backend is not part of this lab experiment: mock every operation the screen calls',
  operations: task.operations ?? [],
});

export type ReviewSubject = NonNullable<AgentRunRequest['reviewOf']>;

export const NOTHING_TO_REVIEW = 'nothing to review yet: run an agent on the task first';

/** A step about to run (or to be previewed): who, what kind, its run id, what it is told. */
export interface StepDraft {
  readonly index: number;
  readonly role: AgentRole;
  readonly kind: LabStepKind;
  readonly runId: string;
  readonly feedback: string | null;
  readonly request: LabStepRequest;
  /** The task's attempt for an execution: the executions so far, this one included. */
  readonly attempt: number;
}

/** How a step's output is checked: by whom, on which task, and whether its files are its own. */
export interface StepCheck {
  readonly role: AgentRole;
  readonly task: Task;
  readonly related?: readonly Task[];
  readonly reviewOf?: ReviewSubject;
  /** Executions and QA write files: they are committed and checked in the worktree. */
  readonly writes: boolean;
}

/** What a step runs, and the experiment's task as an execution leaves it (attempt, effort). */
export interface StepPlan {
  readonly spec: Omit<AgentRunSpec, 'controller'>;
  readonly check: StepCheck;
  readonly task: Task | null;
}

/** The work a reviewer judges: the task as its author had it, the result, and whether it is QA's. */
export interface ReviewTarget {
  readonly task: Task;
  readonly result: AgentResult;
  readonly ofQa: boolean;
}

export class LabPlanner extends OrchestratorPart {
  /** What the step runs in the experiment's worktree (as it is, or as it will be). */
  plan(experiment: LabExperiment, draft: StepDraft, workspace: TaskWorkspace | null): StepPlan {
    if (draft.kind === LabStepKind.Review) return this.planReview(experiment, draft, workspace);
    if (draft.kind === LabStepKind.Verify)
      return this.planVerification(experiment, draft, workspace);
    return this.planExecution(experiment, draft, workspace);
  }

  /**
   * A frontend task whose backend is not done runs on contract mocks (test mode, FE-DATA-07). An
   * experiment on the skeleton or on another experiment has no backend of its own: always mocks.
   */
  readInTestMode(task: Task, experiment?: LabExperiment): ReturnType<typeof readInTestMode> {
    const apart = (experiment?.base?.kind ?? LabBase.Main) !== LabBase.Main;
    if (apart && task.role === AgentRole.FrontendAgent)
      return {
        task: addContractMocks(task),
        testMode: { pendingBackend: [describeAbsentBackend(task)] },
      };
    return readInTestMode(task, this.store.listTasks(this.deps.projectId));
  }

  /**
   * What an executing step is told: the reviews that asked for changes and the checks that failed
   * since the task was last done, as a rework in the Factory hears them.
   */
  collectFeedback(experiment: LabExperiment): string | null {
    const lines = listStepsSinceExecution(experiment.steps).flatMap(step =>
      this.describeStepFeedback(step)
    );
    return lines.join('\n\n') || null;
  }

  /**
   * What the reviewer judges: the latest execution of the experiment (QA's latest verification for
   * the QA reviewer of a tested task); without one, the latest result of the backlog task.
   */
  findReviewTarget(experiment: LabExperiment, reviewer: AgentRole): ReviewTarget | null {
    const task = this.kernel.requireTask(experiment.id);
    const ofQa = reviewsQaTests(reviewer, task);
    const wanted = ofQa ? LabStepKind.Verify : LabStepKind.Execute;
    const own = experiment.steps
      .filter(step => step.kind === wanted)
      .map(step => this.store.findResult(step.runId))
      .findLast(result => result !== undefined);
    const result = own ?? this.findSourceResult(experiment, ofQa);
    if (!result) return null;
    return { task: ofQa ? buildQaTask(task) : task, result, ofQa };
  }

  private describeStepFeedback(step: LabStep): string[] {
    if (step.kind !== LabStepKind.Review)
      return step.gates && !step.gates.passed && step.gates.reason ? [step.gates.reason] : [];
    const result = this.store.findResult(step.runId);
    return result && readVerdict(result) === LabVerdict.ChangesRequested
      ? [`${step.role}: ${buildReviewFeedback(result)}`]
      : [];
  }

  /** The agent does the task; a later execution hears what the reviews and checks found. */
  private planExecution(
    experiment: LabExperiment,
    draft: StepDraft,
    workspace: TaskWorkspace | null
  ): StepPlan {
    const task = this.describeTaskForStep(experiment, draft);
    const related = this.kernel.findRelatedTasks(task);
    const feedback = [draft.feedback, workspace?.note].filter(Boolean).join('\n\n') || null;
    const read = this.readInTestMode(task, experiment);
    return {
      spec: {
        task,
        role: draft.role,
        runId: draft.runId,
        context: this.deps.contextBuilder.build(read.task, related, {
          artifacts: this.store.listCurrentArtifacts(),
        }),
        extra: {
          ...this.buildExtra({ feedback, related, workspace }),
          ...(read.testMode ? { testMode: read.testMode } : {}),
        },
        workspace,
        ...(draft.request.prompt ? { prompt: draft.request.prompt } : {}),
        ...(draft.request.model ? { model: draft.request.model } : {}),
      },
      check: { role: draft.role, task, related, writes: true },
      task,
    };
  }

  /**
   * QA verifies the task on the running product. The Product preview serves main unless it is
   * switched to the experiment's branch.
   */
  private planVerification(
    experiment: LabExperiment,
    draft: StepDraft,
    workspace: TaskWorkspace | null
  ): StepPlan {
    const verified = this.kernel.requireTask(experiment.id);
    const qaTask = buildQaTask(verified);
    return {
      spec: {
        task: qaTask,
        role: AgentRole.QaAgent,
        runId: draft.runId,
        context: this.deps.contextBuilder.build(qaTask, [verified], {
          artifacts: this.store.listCurrentArtifacts(),
        }),
        extra: this.buildExtra({ feedback: null, related: [verified], workspace }),
        workspace,
        purpose: RunPurpose.Qa,
        ...(draft.request.prompt ? { prompt: draft.request.prompt } : {}),
        ...(draft.request.model ? { model: draft.request.model } : {}),
      },
      check: { role: AgentRole.QaAgent, task: qaTask, related: [verified], writes: true },
      task: null,
    };
  }

  /** A reviewer judges the latest work of the experiment (or of the backlog task it copies). */
  private planReview(
    experiment: LabExperiment,
    draft: StepDraft,
    workspace: TaskWorkspace | null
  ): StepPlan {
    const target = this.findReviewTarget(experiment, draft.role);
    if (!target) throw new Error(NOTHING_TO_REVIEW);
    const reviewOf = this.describeReviewSubject(experiment, { target, workspace });
    const related = reviewOf.related ?? [];
    return {
      spec: {
        task: target.task,
        role: draft.role,
        runId: draft.runId,
        context: this.deps.contextBuilder.buildReview(
          { task: target.task, reviewed: target.result, related },
          this.store.listCurrentArtifacts(),
          draft.role
        ),
        extra: this.buildExtra({ feedback: null, related, workspace, reviewOf }),
        workspace,
        purpose: target.ofQa ? RunPurpose.QaReview : RunPurpose.Review,
        ...(draft.request.prompt ? { prompt: draft.request.prompt } : {}),
        ...(draft.request.model ? { model: draft.request.model } : {}),
      },
      check: { role: draft.role, task: target.task, reviewOf, writes: false },
      task: null,
    };
  }

  private buildExtra(given: {
    readonly feedback: string | null;
    readonly related: readonly Task[];
    readonly workspace: TaskWorkspace | null;
    readonly reviewOf?: ReviewSubject;
  }): AgentRunSpec['extra'] {
    return {
      feedback: given.feedback,
      related: given.related,
      upstream: this.parts.backlog.readUpstream(),
      decisions: this.store.listDecisions(),
      ...(given.reviewOf ? { reviewOf: given.reviewOf } : {}),
      ...(given.workspace ? { workspaceRoot: given.workspace.root } : {}),
    };
  }

  /** The task as this execution reads it: its attempt counts the executions, its effort the person's. */
  private describeTaskForStep(experiment: LabExperiment, draft: StepDraft): Task {
    const { effort: _effort, ...stored } = this.kernel.requireTask(experiment.id);
    const { effort } = draft.request;
    return {
      ...stored,
      attempt: draft.attempt,
      ...(effort ? { effort } : {}),
      updatedAt: new Date().toISOString(),
    };
  }

  private findSourceResult(experiment: LabExperiment, ofQa: boolean): AgentResult | undefined {
    const sourceId = experiment.sourceTaskId;
    if (!sourceId) return undefined;
    return ofQa ? this.store.listQaResults(sourceId).at(-1) : this.store.findLatestResult(sourceId);
  }

  private describeReviewSubject(
    experiment: LabExperiment,
    reviewed: { readonly target: ReviewTarget; readonly workspace: TaskWorkspace | null }
  ): ReviewSubject {
    const { target, workspace } = reviewed;
    const files = [
      ...this.listBranchFiles(workspace),
      ...target.result.changedFiles.map(file => file.path),
    ];
    const previous = selectPreviousReview(
      this.store.listReviews(experiment.id, target.ofQa),
      runId => this.store.run(runId)?.revision ?? null
    );
    const related = target.ofQa ? [this.kernel.requireTask(experiment.id)] : [];
    return {
      task: target.task,
      result: target.result,
      files: [...new Set(files)],
      ...(related.length ? { related } : {}),
      ...(previous ? { previous } : {}),
    };
  }

  /** The files of the experiment's branch; none before its worktree exists (a preview). */
  private listBranchFiles(workspace: TaskWorkspace | null): string[] {
    const worktrees = this.deps.worktrees;
    if (!workspace || !worktrees || !existsSync(workspace.root)) return [];
    return worktrees.listBranchFiles(workspace.root);
  }
}
