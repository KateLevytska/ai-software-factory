import { LabBase, LabStepKind, LabVerdict } from '@contracts';

/** Text of the Agent lab (FE-TEXT-01). */
export const LAB_TEXT = {
  title: 'Agent lab',
  lead: 'Try one agent on one task, then add the next agent to the same work: the executor, its reviewer, QA, the executor again with what they found. Each experiment has its own copy of the task and its own branch; nothing reaches the backlog, main or the run metrics.',
  manualHint:
    'The Factory is in Auto: after Start it also runs the backlog by itself. Switch to Manual to test agents one at a time.',
  loading: 'Loading the lab…',
  autopilot: 'Autopilot:',
  planReview: '+ review',
  planQa: '+ QA',
  stopPlan: 'stop after this step',
  unreachable: 'The lab could not be read from the orchestrator.',
  experiments: 'Experiments',
  empty: 'No experiments yet: start an agent above.',
  qaNote:
    'QA tests the running product (Product preview), which serves main: work of an experiment that is not in main is not what its tests reach.',
} as const;

export const LAUNCHER_TEXT = {
  heading: 'Start an agent',
  agent: 'Agent',
  task: 'Task',
  effort: 'Effort',
  effortHint: 'Only for an agent that does the task itself; reviews and QA use the role’s own.',
  effortAuto: 'Factory chooses',
  newTask: '+ New task for this agent',
  run: 'Run',
  fullstack: 'Full stack · backend, then frontend',
  fullstackHint: 'One task for both: the backend agent builds its part, then the frontend agent builds the screen on that branch; each with its reviewer when ticked, QA at the end.',
  frontendKind: 'Frontend part',
  model: 'Model',
  modelDefault: 'Role’s own',
  plan: 'Then',
  planReview: '+ review',
  planReviewHint: 'The role’s reviewer judges the result; the agent takes the findings back until approval (up to 2 times).',
  planQa: '+ QA',
  planQaHint: 'The QA agent verifies the result on the running product.',
  planHint: 'The next agents start on their own after this one; the model applies to all of them.',
  noTasks: 'No backlog task for this agent: write one.',
  reviewerHint:
    'A reviewer judges the work of a task: the task’s latest result in the backlog, or what an agent did in an experiment.',
  newTaskHeading: 'New task for',
  newTaskIntro:
    'It lives only in the lab: the agent does it on a branch of its own, and you can add a reviewer or QA after it.',
  createAndRun: 'Create and run',
  base: 'Code from',
  baseHint:
    'A task you write runs apart from the run: on the skeleton with the approved artifacts, or on the branch of an earlier experiment.',
} as const;

/** Models a step may run on, besides those the project's roles already use. */
/** The launcher's pseudo-agent: the backend agent, then the frontend agent (autopilot). */
export const FULLSTACK_OPTION = 'full-stack';

export const MODEL_CATALOGUE: readonly string[] = [
  'claude-opus-5-5',
  'claude-sonnet-5-5',
  'claude-haiku-5-5',
];

/** The value of an experiment base in the launcher's select: `experiment:LAB-02`. */
export const EXPERIMENT_BASE_PREFIX = `${LabBase.Experiment}:`;

/** Where an experiment's code starts, as the lab names it. */
export const BASE_TEXT: Readonly<Record<LabBase, string>> = {
  [LabBase.Skeleton]: 'Skeleton + approved artifacts',
  [LabBase.Experiment]: 'Experiment',
  [LabBase.Main]: 'Main of the run',
};

export const EXPERIMENT_TEXT = {
  copyOf: 'Copy of',
  codeFrom: 'code from',
  draftHeading: 'The analyst drafted',
  runDraft: 'Run drafted task',
  draftHint:
    'It runs as an experiment of its own. Its code starts on the skeleton with the approved artifacts, or on the branch of an experiment (the architect’s contract).',
  draftBase: 'Code from',
  ownTask: 'Your task',
  branch: 'Branch',
  nextAgent: 'Next agent',
  run: 'Run',
  stop: 'Stop',
  delete: 'Delete',
  cancel: 'Cancel',
  deleteQuestion: 'Delete it with its runs, worktree and branch? Its analytics go too.',
  running: 'running…',
  total: 'Total',
  noSteps: 'No agent has worked on it yet.',
  feedback: 'It was told',
  turnsUnit: 'turns',
  testMode:
    'Test mode: the backend of this task is not done. The frontend agent writes mocks of the API contract and runs on them (npm run start:mock); Product preview serves the branch on the mocks, without the backend.',
  columns: {
    step: '#',
    agent: 'Agent',
    status: 'Status',
    model: 'Model · effort',
    time: 'Time',
    turns: 'Turns',
    tokens: 'Tokens in / out',
    cost: 'Cost',
    checks: 'Checks',
    review: 'Review',
  },
} as const;

/** What an agent does in a step, as the lab says it. */
export const STEP_KIND_TEXT: Readonly<Record<LabStepKind, string>> = {
  [LabStepKind.Execute]: 'does the task',
  [LabStepKind.Review]: 'reviews',
  [LabStepKind.Verify]: 'verifies on the product',
};

export const VERDICT_TEXT: Readonly<Record<LabVerdict, string>> = {
  [LabVerdict.Approved]: 'approved',
  [LabVerdict.ChangesRequested]: 'changes requested',
};

/** The task option that opens the form of a new task for the chosen agent. */
export const NEW_TASK_OPTION = '';

/** The group of experiments on tasks written in the lab. */
export const OWN_TASKS_GROUP = {
  key: 'own',
  title: 'Tasks written in the lab',
} as const;

/** Text of the run details under a step: analytics, prompt, review report (FE-TEXT-01). */
export const RUN_DETAILS_TEXT = {
  analytics: 'Analytics',
  prompt: 'Prompt',
  report: 'Review report',
  system: 'System prompt (appended to the SDK preset)',
  task: 'Task prompt',
  noPrompt: 'The prompt of this run was not recorded (it ran before the lab kept prompts).',
  loadingPrompt: 'Loading the prompt…',
  noFindings: 'No findings.',
  incorrect: 'Incorrect',
  incorrectHint:
    'The finding is wrong: it becomes a test case of the reviewer, which reads it until you set it to fixed.',
  reason: 'Why it is incorrect',
  save: 'Save as test case',
  cancel: 'Cancel',
  edited: 'edited prompt',
  columns: {
    severity: 'Severity',
    rule: 'Rule',
    file: 'File',
    message: 'Finding',
    case: 'Test case',
  },
} as const;

/** Text of the prompt editor of the next step (FE-TEXT-01). */
export const PROMPT_EDITOR_TEXT = {
  show: 'Prompt…',
  heading: 'Prompt of the next agent',
  intro:
    'What the agent will be told. Edit it and run: the agent gets your text in a fresh session. {{PREFLIGHT_COMMAND}} is replaced by the task check command.',
  system: 'System prompt',
  task: 'Task prompt',
  tokens: 'tokens (estimate)',
  run: 'Run with this prompt',
  cancel: 'Cancel',
} as const;

/** Text of the code and site of an experiment (FE-TEXT-01). */
export const CODE_TEXT = {
  heading: 'Code',
  open: 'Code and site',
  loading: 'Reading the branch…',
  empty: 'No changes against main yet.',
  noWorktree: 'No agent has worked in this experiment yet.',
  files: 'files',
  serve: 'Serve this branch in Product preview',
  serveMain: 'Back to main',
  openPreview: 'Open Product preview',
  serveHint:
    'Manual mode only: the preview restarts on this branch, then on main again when you go back.',
} as const;

/** Text of the agents' comparison and the reviewers' test cases (FE-TEXT-01). */
export const ANALYTICS_TEXT = {
  heading: 'Agents compared',
  lead: 'Averages over every run in the lab. Approval: for an executor, its executions a later review approved; for a reviewer, its approvals.',
  empty: 'No runs yet.',
  downloadCsv: 'Download CSV (per run)',
  downloadJson: 'Download JSON',
  columns: {
    agent: 'Agent',
    runs: 'Runs',
    checks: 'Checks pass',
    approval: 'Approval',
    cost: 'Avg cost',
    time: 'Avg time',
    turns: 'Avg turns',
    tokens: 'Avg tokens in / out',
    cache: 'Cache hit',
    tools: 'Avg tool calls',
    denied: 'Avg denied',
    repeated: 'Avg re-reads',
    total: 'Total cost',
  },
  casesHeading: 'Reviewers’ test cases',
  casesLead:
    'Findings you judged incorrect, in each reviewer’s test-cases.md. Set a case to fixed in the file once its skill or checklist is fixed.',
  open: 'open',
  fixed: 'fixed',
  noCases: 'No test cases yet.',
} as const;
