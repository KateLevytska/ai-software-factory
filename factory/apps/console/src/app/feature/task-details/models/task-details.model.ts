import { HumanDecisionKind, type ReturnRecipient, type Run } from '@contracts';

/** Time of a task as the page shows it. */
export interface TaskTimeViewModel {
  readonly elapsed: string;
  readonly agents: string;
  readonly checks: string;
  readonly human: string;
}

export interface TaskLinkViewModel {
  readonly label: string;
  readonly url: string | null;
}

/** A decision a person takes with the comment field of the task page. */
export type CommentDecisionKind =
  | HumanDecisionKind.Correct
  | HumanDecisionKind.Stop
  | HumanDecisionKind.Resume
  | HumanDecisionKind.Comment
  | HumanDecisionKind.Reopen
  | HumanDecisionKind.Accept;

export interface CommentDecision {
  readonly kind: CommentDecisionKind;
  readonly comment?: string;
  /** Send back: who gets the report; the developer when absent (24.11). */
  readonly recipient?: ReturnRecipient;
}

/** One source of a run's context, as the orchestrator reports it in `run.context_built`. */
export interface ContextSource {
  readonly layer: string;
  readonly ref: string;
  readonly tokens: number;
}

/** A context layer of a run with its sources and its share of the tokens. */
export interface ContextLayerViewModel {
  readonly id: string;
  readonly label: string;
  readonly items: readonly ContextSource[];
  readonly tokens: number;
  readonly share: number;
}

/** One step of a run on its timeline. */
export interface TimelineLine {
  readonly seq: number;
  readonly ts: string;
  readonly text: string;
  /** Result of a tool call: ✓, failed, denied by the factory, or … while it runs. */
  readonly result: string | null;
  readonly failed: boolean;
}

/** A run of the task as its tab shows it. */
export interface TaskRunOption {
  readonly run: Run;
  readonly label: string;
}
