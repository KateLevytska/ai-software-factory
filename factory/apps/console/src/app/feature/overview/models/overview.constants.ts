import { EventType, GateOutcome, ProviderKind, ToolOutcome } from '@contracts';
import { StreamStatus } from '@core/realtime/stream-status.enum';

/** User-facing text of the overview page (FE-TEXT-01). */
export const OVERVIEW_TEXT = {
  title: 'Factory overview',
  start: 'Start',
  pause: 'Pause',
  reset: 'Reset demo',
  running: 'Running',
  paused: 'Paused',
  pausedBanner:
    'The factory is paused: tasks wait in the queue and nothing starts. It is paused after every restart of the orchestrator.',
  manualBanner:
    'Manual mode: the Factory starts nothing by itself. Start agents one at a time in the Agent lab, or switch to Auto.',
  openLab: 'Open the Agent lab',
  board: 'Tasks',
  attention: 'Needs your attention',
  attentionEmpty: 'Nothing waits for you. The factory works on its own.',
  activity: 'Live activity',
  activityOrder: 'newest first',
  activityEmpty: 'Press Start to run the backlog.',
  important: 'Important only',
  everything: 'Everything',
  connection: {
    [StreamStatus.Open]: 'Live',
    [StreamStatus.Connecting]: 'Reconnecting…',
    [StreamStatus.Closed]: 'Offline',
  },
  repository: { github: 'GitHub', local: 'local branches', none: 'no repository' },
  parallel: 'agents at once, one per role',
  kpi: {
    tasks: 'Tasks done',
    runs: 'Agent runs',
    reworks: 'Automatic reworks',
    human: 'Your decisions',
    approvals: 'approvals',
    answers: 'answers',
    corrections: 'corrections',
    tokens: 'Tokens in / out',
    cost: 'Cost',
    time: 'Work time',
    sinceStart: 'since the start',
    agents: 'agents',
    checks: 'checks',
    waitingForYou: 'waiting for you',
    billing: {
      [ProviderKind.Subscription]: 'subscription · not billed (API-price equivalent)',
      [ProviderKind.Api]: 'API · billed per token',
      [ProviderKind.Fake]: 'demo · nothing spent',
    } satisfies Record<ProviderKind, string>,
  },
  blocked: {
    whatToDo: 'What you can do',
    details: 'Technical reason',
    agentSays: 'The agent says',
    resume: 'Resume',
    commentLabel: 'Comment for the agent',
    commentPlaceholder: 'What should the agent do differently?',
  },
} as const;

/** Events the "Important only" feed keeps: states, failures, decisions, repository steps. */
export const IMPORTANT_EVENTS: ReadonlySet<string> = new Set<string>([
  EventType.FactoryStarted,
  EventType.FactoryPaused,
  EventType.FactoryIdle,
  EventType.TaskCreated,
  EventType.TaskStateChanged,
  EventType.RunStarted,
  EventType.RunFinished,
  EventType.HumanDecision,
  EventType.ArtifactVersioned,
  EventType.RepoChanged,
]);

/** Event outcomes the "Important only" feed always keeps: a failed check, a refused tool call. */
export const PROBLEM_STATUS: ReadonlySet<string> = new Set<string>([
  GateOutcome.Fail,
  ToolOutcome.Denied,
]);

/** Query parameter of the board's state filter. */
export const STATES_PARAM = 'states';
/** The board search in the address (?q=sign-in qa), so a link opens the same cards (case 38). */
export const QUERY_PARAM = 'q';
