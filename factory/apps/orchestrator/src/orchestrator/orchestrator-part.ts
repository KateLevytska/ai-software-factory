// The base of every part of the orchestrator: the shared kernel, the dependencies, the other
// parts, and the way to hand a task on (the pipeline the facade implements).
import type { Task } from '../../../../packages/contracts/src/index.ts';
import type { EnvironmentPhase } from '../domain/state-machine.ts';
import type { ReturnStep } from '../domain/transition-input.ts';
import type { AgentResult } from '../runtime/provider.ts';
import type { TaskWorkspace } from '../runtime/worktrees.ts';
import type { FactoryStore } from '../store/database.ts';
import type { AgentRuns } from './agent-runs.ts';
import type { BacklogService } from './backlog-service.ts';
import type { OrchestratorDeps } from './orchestrator.types.ts';
import type { QualityGates } from './quality-gates.ts';
import type { MergeStep } from './merge-step.ts';
import type { RepositoryIntegration } from './repository-integration.ts';
import type { ReviewStep } from './review-step.ts';
import type { Scheduler } from './scheduler.ts';
import type { TaskKernel } from './task-kernel.ts';
import type { TestingStep } from './testing-step.ts';
import type { ValidationStep } from './validation-step.ts';
import type { DesignReviewStep } from './design-review-step.ts';

/** The parts a step hands work to. */
export interface OrchestratorParts {
  readonly backlog: BacklogService;
  readonly integration: RepositoryIntegration;
  /** Approved work into main, conflicts resolved by their owners (run-4, case 20). */
  readonly merges: MergeStep;
  readonly agentRuns: AgentRuns;
  readonly gates: QualityGates;
  readonly reviews: ReviewStep;
  /** The designer looks at the screens of merged frontend work before QA (run-6). */
  readonly design: DesignReviewStep;
  readonly testing: TestingStep;
  readonly validation: ValidationStep;
  readonly scheduler: Scheduler;
}

/** What one part asks of the others: a task moves on through the pipeline. */
export interface Pipeline {
  readonly parts: OrchestratorParts;
  /** Opens tasks whose dependencies are done and starts what can run. */
  scheduleTasks(): void;
  /** Runs a task: its agent, then its checks, review and testing. */
  executeTask(task: Task): Promise<void>;
  /** The gates again on a run's result, after a waiver decision. */
  continueValidation(task: Task, result: AgentResult): Promise<void>;
  /** QA verification again, after the product did not run. */
  continueTesting(task: Task, runId: string): Promise<void>;
  /** The checks or QA again, once the environment works. */
  continueAfterEnvironment(task: Task, resumed: EnvironmentResume): Task;
  /** The same work reviewed again, after the reviewer's output was invalid. */
  retryReview(task: Task, result: AgentResult, cause: string): Task;
  /** The review of a task that waits in REVIEW (paused before it, or stopped by a restart). */
  continueReview(task: Task, result: AgentResult): Promise<void>;
  /** A person sends the work to the code reviewer or to testing again, with her report (24.11). */
  sendBack(task: Task, sent: SentBackWork): Task;
}

/** The work a person sends back to a step after its executor: the run's result and why. */
export interface SentBackWork {
  readonly step: ReturnStep;
  readonly result: AgentResult;
  readonly cause: string;
}

/** A task stopped on the environment goes on in the phase it stopped in, with its run's result. */
export interface EnvironmentResume {
  readonly phase: EnvironmentPhase;
  readonly result: AgentResult;
  readonly cause: string;
}

/** A run of a task as the steps after it see it: where it lives and how to cancel it. */
export interface TaskRunRef {
  readonly runId: string;
  readonly signal: AbortSignal;
  readonly workspace: TaskWorkspace | null;
}

/** A run of a task with the agent's result. */
export interface StepRun extends TaskRunRef {
  readonly result: AgentResult;
}

/** A sub-run (review, QA) of the task's run: what a person's stop cancels while it goes on. */
interface SubRun {
  readonly taskId: string;
  readonly runId: string;
  readonly signal: AbortSignal;
}

export abstract class OrchestratorPart {
  protected readonly kernel: TaskKernel;
  protected readonly pipeline: Pipeline;

  constructor(kernel: TaskKernel, pipeline: Pipeline) {
    this.kernel = kernel;
    this.pipeline = pipeline;
  }

  protected get deps(): OrchestratorDeps {
    return this.kernel.deps;
  }

  protected get store(): FactoryStore {
    return this.kernel.deps.store;
  }

  protected get parts(): OrchestratorParts {
    return this.pipeline.parts;
  }

  /** Adds a line to what the next attempt of a task reads. */
  protected appendFeedback(taskId: string, line: string): void {
    const feedback = [this.store.readFeedback(taskId), line].filter(Boolean).join('\n');
    this.store.saveFeedback(taskId, feedback);
  }

  /** Whether a task is still in a state (a person may have stopped or corrected it meanwhile). */
  protected isStillIn(taskId: string, state: Task['state']): boolean {
    return this.kernel.requireTask(taskId).state === state;
  }

  /** Runs work as the task's active run, cancelled with the task's run; the task's run is active again after. */
  protected async runAsSubRun<Result>(
    sub: SubRun,
    work: (controller: AbortController) => Promise<Result>
  ): Promise<Result> {
    const active = this.kernel.active.get(sub.taskId);
    const controller = new AbortController();
    sub.signal.addEventListener('abort', () => controller.abort(sub.signal.reason), { once: true });
    // The sub-run's agent claims its own role when it starts (run-3, case 63).
    if (active) this.kernel.active.set(sub.taskId, { runId: sub.runId, controller, role: null });
    try {
      return await work(controller);
    } finally {
      if (active) this.kernel.active.set(sub.taskId, active);
    }
  }
}
