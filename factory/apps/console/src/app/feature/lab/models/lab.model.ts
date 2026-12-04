import type { AgentRole, LabFinding, RunAnalytics, RunStatus } from '@contracts';

/** An agent the lab can start, as the selects show it. */
export interface LabAgentOption {
  readonly role: AgentRole;
  readonly label: string;
}

/** A task an agent can take, as the task select shows it. */
export interface LabTaskOption {
  readonly id: string;
  readonly label: string;
}

/** What the person starts: an agent on a backlog task (or on a task written for it). */
export interface LabLaunch {
  readonly role: AgentRole;
  readonly effort: string | null;
}

/** One step of an experiment as its table row shows it. */
export interface LabStepRow {
  readonly index: number;
  readonly role: AgentRole;
  readonly agent: string;
  readonly does: string;
  readonly status: RunStatus;
  readonly running: boolean;
  readonly model: string;
  readonly time: string;
  readonly turns: number;
  readonly tokens: string;
  readonly cost: string;
  /** `12/12` or `10/12`; null before the checks ran. */
  readonly checks: string | null;
  readonly checksPassed: boolean | null;
  readonly failedChecks: string;
  readonly review: string | null;
  readonly summary: string;
  readonly feedback: string | null;
  readonly runId: string;
  readonly promptEdited: boolean;
  readonly analytics: RunAnalytics | null;
  /** The review report of a review step; null for other steps. */
  readonly findings: readonly LabFinding[] | null;
}

/** An experiment as its card shows it. */
export interface LabExperimentCard {
  readonly id: string;
  readonly title: string;
  readonly sourceTaskId: string | null;
  readonly branch: string | null;
  readonly running: boolean;
  readonly rows: readonly LabStepRow[];
  readonly total: { readonly time: string; readonly turns: number; readonly cost: string };
  readonly agents: readonly LabAgentOption[];
  readonly hasVerification: boolean;
  /** The frontend works on contract mocks: its backend is not done (FE-DATA-07). */
  readonly testMode: boolean;
  /** Where its code starts: `Skeleton + approved artifacts`, `Experiment LAB-02`, `Main of the run`. */
  readonly base: string;
  /** The task the analyst drafted in a Task brief experiment; null otherwise. */
  readonly draft: LabDraftView | null;
}

/** The analyst's drafted task as the card shows it. */
export interface LabDraftView {
  readonly title: string;
  readonly role: AgentRole;
  readonly agent: string;
}

/** Where a task written in the lab starts its code, as the launcher's select offers it. */
export interface LabBaseOption {
  readonly value: string;
  readonly label: string;
}

/** Experiments on one backlog task (or on tasks written in the lab), side by side. */
export interface LabGroup {
  readonly key: string;
  readonly title: string;
  readonly cards: readonly LabExperimentCard[];
}

/** One line of a run's analytics: what is measured and its value. */
export interface AnalyticsLine {
  readonly label: string;
  readonly value: string;
}

/** One agent's averages as the comparison table shows them. */
export interface AgentAnalyticsRow {
  readonly role: AgentRole;
  readonly agent: string;
  readonly runs: string;
  readonly checks: string;
  readonly approval: string;
  readonly cost: string;
  readonly time: string;
  readonly turns: number;
  readonly tokens: string;
  readonly cache: string;
  readonly tools: number;
  readonly denied: number;
  readonly repeated: number;
  readonly total: string;
}
