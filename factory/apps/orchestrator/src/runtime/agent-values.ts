// The closed sets of values in what an agent reports: its progress events and its structured
// result (io-contract.json#/output). The agent writes the values as JSON strings; these are them.

/** Kinds of progress events of a run. */
export enum ProgressType {
  SkillLoaded = 'skill_loaded',
  PromptBuilt = 'prompt_built',
  ToolCall = 'tool_call',
  ToolResult = 'tool_result',
  FileChanged = 'file_changed',
  Usage = 'usage',
  UsageTotal = 'usage_total',
  Cost = 'cost',
}

/** How a tool call ended (shared with the console through the contracts). */
export { ToolOutcome } from '../../../../packages/contracts/src/index.ts';

/** How the agent says its run ended. */
export enum AgentStatus {
  Completed = 'completed',
  NeedsRework = 'needs_rework',
  NeedsInput = 'needs_input',
  Failed = 'failed',
}

/** What happened to a file of the product repository. */
export enum FileChange {
  Added = 'added',
  Modified = 'modified',
  Deleted = 'deleted',
}

/** What happened to an approved artifact (a contract operation, an entity …). */
export enum ArtifactChange {
  Added = 'added',
  Changed = 'changed',
  Removed = 'removed',
}

/** How far the agent says its tests cover an acceptance criterion. */
export enum AcCoverage {
  Covered = 'covered',
  Partial = 'partial',
  NotCovered = 'not_covered',
}

/** How QA verified an acceptance criterion of a task. */
export enum VerificationOutcome {
  Passed = 'passed',
  Failed = 'failed',
  /** Not observable from outside: the task's own tests prove it. */
  Internal = 'internal',
  /** Verified later, with the task that makes it verifiable. */
  Deferred = 'deferred',
}

export enum FindingSeverity {
  Blocking = 'blocking',
  Major = 'major',
  Minor = 'minor',
}

/**
 * Where a finding of a re-review comes from (run-4, cases 19 and 40): a previous finding still open
 * (`missed`), the rework since put it there (`rework`), it came with main (`main`), or — in a design
 * review — a part of the screen the previous screenshots did not show (`unseen`).
 */
export enum FindingOrigin {
  Missed = 'missed',
  Rework = 'rework',
  Main = 'main',
  Unseen = 'unseen',
}

export enum ReviewVerdict {
  Approve = 'approve',
  RequestChanges = 'request_changes',
}
