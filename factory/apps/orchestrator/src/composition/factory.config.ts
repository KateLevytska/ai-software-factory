import { AgentRole } from '../../../../packages/contracts/src/index.ts';

// Defaults of the Factory's limits, for real agents and for the fake demo.
/** Pauses before trying an overloaded provider again: 1, 5 and 15 minutes. */
const OVERLOAD_PAUSES_MS = { first: 60_000, second: 300_000, last: 900_000 } as const;

export const FACTORY_DEFAULTS = {
  maxRunCostUsd: 5,
  // One verification: QA, the review of its tests and one fix of them. On opus (run-6) a first QA
  // run and its review alone cost $4.29 (F-02), so $4 left no room for the fix.
  maxVerificationCostUsd: 10,
  /** A run of real agents needs this much free disk where Claude Code and the tests write (3 GiB). */
  minFreeDiskBytes: 3_221_225_472,
  fakeModel: 'claude-sonnet-5-5',
  /** With a worktree per task the roles work in parallel; in one shared tree real agents go one at a time. */
  concurrency: { worktrees: 5, shared: 1, fake: 2 },
  perRole: { real: 1, fake: 2 },
  /**
   * QA reviewers read the tests and run nothing, so two review two tasks at once. QA agents stay
   * one per layer: they all test one running product with one database (run-6).
   */
  perRoleLimits: {
    [AgentRole.QaReviewer]: 2,
    // Two frontend agents and reviewers while the frontend is the only line left (owner, 02.12):
    // with the backend done one agent held the run's end and QA stood idle. From a run's start
    // two made more than QA took in (run-12: 16 tasks in IN_TEST), so a new run starts with one.
    [AgentRole.FrontendAgent]: 2,
    [AgentRole.FrontendReviewer]: 2,
  },
  /** 1, 5 and 15 minutes: an overload (HTTP 529) usually passes within minutes. */
  overloadRetryDelaysMs: [
    OVERLOAD_PAUSES_MS.first,
    OVERLOAD_PAUSES_MS.second,
    OVERLOAD_PAUSES_MS.last,
  ],
} as const;
