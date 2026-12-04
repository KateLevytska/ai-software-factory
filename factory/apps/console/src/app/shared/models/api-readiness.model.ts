import type { ApiOperationViewModel } from './open-api.model';
import type { ApiReadiness } from './api-readiness.enum';

/** Readiness of one operation and the task behind it. */
export interface OperationReadiness {
  readonly readiness: ApiReadiness;
  /** `B-07 · Backlog`, or why no task stands behind it. */
  readonly task: string;
}

/** An operation with how far it is built. */
export interface ReadyOperationViewModel {
  readonly operation: ApiOperationViewModel;
  readonly readiness: OperationReadiness;
}

/** A tag of the contract with its operations and their readiness. */
export interface ReadyGroupViewModel {
  readonly tag: string;
  readonly operations: readonly ReadyOperationViewModel[];
}
