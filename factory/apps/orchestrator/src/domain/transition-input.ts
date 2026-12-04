// What can happen to a task (the inputs of δ, thesis 2.4.3): the scheduler, the agent, the
// Quality Service, the reviewer, QA, the environment and a person.
import type { HumanDecisionKind } from '../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../runtime/provider.ts';

export enum TransitionType {
  DepsSatisfied = 'deps_satisfied',
  RunStarted = 'run_started',
  /** QA takes a merged task (READY_TO_TEST → IN_TEST). */
  TestStarted = 'test_started',
  AgentFinished = 'agent_finished',
  QualityResult = 'quality_result',
  ReviewResult = 'review_result',
  TestResult = 'test_result',
  /** The designer's review of the built screens asked for changes (before QA, in IN_TEST). */
  DesignReviewResult = 'design_review_result',
  Revalidate = 'revalidate',
  HandedBack = 'handed_back',
  DefectsReported = 'defects_reported',
  DefectFound = 'defect_found',
  Interrupted = 'interrupted',
  EnvironmentFailed = 'environment_failed',
  EnvironmentFixed = 'environment_fixed',
  ReviewRetry = 'review_retry',
  /** A person sends the work to a reviewer or QA again with her report (24.11). */
  SentBack = 'sent_back',
  Human = 'human',
}

/** Where a task sent back to a reviewer or QA goes on. */
export enum ReturnStep {
  /** The code reviewer, on the same work. */
  Review = 'review',
  /** The testing step: the designer's look, QA's tests and their review. */
  Testing = 'testing',
}

/**
 * Where the environment failed: the gates of a run, the QA verification of the running product,
 * or the merge into main for a reason other than a conflict (run-4, case 6: untracked files, a lock).
 */
export enum EnvironmentPhase {
  Checks = 'checks',
  Testing = 'testing',
  Merge = 'merge',
}

/** What a person can decide about a task through δ. */
export type HumanTransitionKind =
  | HumanDecisionKind.Approve
  | HumanDecisionKind.Correct
  | HumanDecisionKind.Stop
  | HumanDecisionKind.Resume
  | HumanDecisionKind.Reopen
  | HumanDecisionKind.Accept;

export type TransitionInput =
  | { readonly type: TransitionType.DepsSatisfied }
  | { readonly type: TransitionType.RunStarted }
  | { readonly type: TransitionType.TestStarted }
  | {
      readonly type: TransitionType.AgentFinished;
      readonly status: AgentResult['status'];
      readonly reason?: string;
    }
  /**
   * Q_auto verdict. A passed run goes to its reviewer first (`review`), then to QA
   * (`testing`). `waiver`: the run failed only on findings the agent reports as a
   * defect of the check itself, so a person decides (WAITING) instead of a rework.
   */
  | {
      readonly type: TransitionType.QualityResult;
      readonly passed: boolean;
      readonly reason?: string;
      readonly review?: boolean;
      readonly testing?: boolean;
      readonly waiver?: boolean;
    }
  /**
   * Q_agent verdict of the reviewer; `error` when its own output failed its gates. `followUp`: a
   * re-review whose serious findings the rework or main brought in (run-4, case 40), not misses.
   */
  | {
      readonly type: TransitionType.ReviewResult;
      readonly providerRefused?: boolean;
      readonly approved: boolean;
      readonly reason?: string;
      readonly error?: string;
      readonly testing?: boolean;
      readonly followUp?: boolean;
    }
  /**
   * QA verdict on the task in IN_TEST (black-box tests of the running product):
   * passed, defects of the task (`reason`), or QA could not produce valid tests (`error`).
   */
  | {
      readonly type: TransitionType.TestResult;
      readonly passed: boolean;
      readonly reason?: string;
      readonly error?: string;
    }
  /**
   * The designer found differences on the built screens (`reason`), or its review was invalid
   * (`error`). A follow-up round repeats no finding of the previous review: what it names the fix
   * or main brought, or the screenshots showed for the first time.
   */
  | {
      readonly type: TransitionType.DesignReviewResult;
      readonly reason?: string;
      readonly error?: string;
      readonly followUp?: boolean;
      /** The design itself needs changes: the task waits (CREATED) for the designer's fix. */
      readonly designFix?: boolean;
    }
  /** A person decided a waiver: the gates run again on the same result. */
  | { readonly type: TransitionType.Revalidate }
  /** The agent handed back to a role the project has: wait (CREATED) for the follow-up task. */
  | { readonly type: TransitionType.HandedBack; readonly reason: string; readonly count?: number }
  /** QA: the run is valid but its tests found defects in other tasks; re-verify after their fixes. */
  | { readonly type: TransitionType.DefectsReported; readonly reason: string }
  /** A QA defect reopens a finished task of the role that owns the broken behaviour. */
  | { readonly type: TransitionType.DefectFound; readonly reason: string }
  /** The process restarted while the task was running: a technical retry, not a failed attempt (thesis 2.4.4). */
  | { readonly type: TransitionType.Interrupted }
  /**
   * A gate (`checks`) or the QA verification (`testing`) failed on the Factory's environment,
   * not on the code, and the Factory could not repair it (run-3, case 9): a technical stop,
   * no automatic rework is spent (thesis 2.4.4: a technical retry is not a content REWORK).
   */
  | {
      readonly type: TransitionType.EnvironmentFailed;
      readonly phase: EnvironmentPhase;
      readonly reason: string;
    }
  /** The environment works again: the same result goes back to its checks or its QA verification. */
  | { readonly type: TransitionType.EnvironmentFixed; readonly phase: EnvironmentPhase }
  /** The reviewer's own output was invalid (a defect of the review, not of the work): review the same result again. */
  | { readonly type: TransitionType.ReviewRetry }
  | { readonly type: TransitionType.SentBack; readonly step: ReturnStep }
  | {
      readonly type: TransitionType.Human;
      readonly kind: HumanTransitionKind;
      readonly comment?: string;
    };

/** The input of one type. */
export type InputOf<Type extends TransitionType> = Extract<
  TransitionInput,
  { readonly type: Type }
>;
