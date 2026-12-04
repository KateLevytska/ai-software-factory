// Metrics by accepted task (run-4, case 47): how often work passes the first time, what an accepted
// task costs and how many runs it takes, and whose problems the returns were. They compare two runs
// of the same brief: a better Factory raises first-pass acceptance and lowers the cost per accepted task.

const RETURN_STATES = new Set(['REWORK', 'BLOCKED']);
const DONE = 'DONE';
const TASK_PURPOSE = 'task';
const SOURCES = ['agent', 'factory', 'environment', 'human'];
const PERCENT = 100;

/** Runs before the events carried a source: the cause and the reason say whose problem it was. */
const SOURCE_BY_CAUSE = {
  review: 'agent',
  quality: 'agent',
  qa: 'agent',
  agent: 'agent',
  environment: 'environment',
  recovery: 'factory',
  factory: 'factory',
  human: 'human',
  handback: 'human',
};
const FACTORY_FAILED =
  /merge into main failed|review agent output invalid|QA review report is invalid/i;

/** Whose problem a return was: recorded by the Factory, or read from its cause for older runs. */
export function readSource(change) {
  if (change.source) return change.source;
  if (FACTORY_FAILED.test(change.reason ?? '')) return 'factory';
  return SOURCE_BY_CAUSE[change.cause] ?? 'factory';
}

const sum = values => values.reduce((total, value) => total + value, 0);
const mean = values => (values.length ? sum(values) / values.length : 0);
const formatShare = (part, whole) =>
  whole ? `${part} of ${whole} (${Math.round((part / whole) * PERCENT)}%)` : `${part} of ${whole}`;

/** Runs of reviewers, QA and merge resolvers, by their ids (runs of older stores carry no purpose). */
const SUB_RUN = /-(?:review|qa\d|merge)/;

/** An executor's own run that the provider did not refuse (a refused run costs nothing). */
const isExecutorAttempt = run =>
  (run.purpose ?? TASK_PURPOSE) === TASK_PURPOSE && !SUB_RUN.test(run.id ?? '') && run.costUsd > 0;

/** The state changes of each task, in order. */
function groupChanges(events) {
  const byTask = new Map();
  for (const event of events.filter(item => item.type === 'task.state_changed' && item.taskId))
    byTask.set(event.taskId, [...(byTask.get(event.taskId) ?? []), event]);
  return byTask;
}

/** What happened to one task: accepted or not, its returns by source, its runs and their cost. */
function summarizeTask(taskId, changes, runs) {
  const own = runs.filter(run => run.taskId === taskId);
  const returns = changes.filter(change => RETURN_STATES.has(change.to));
  return {
    taskId,
    accepted: changes.at(-1)?.to === DONE,
    returns: returns.map(readSource),
    escaped: changes.filter(change => change.from === DONE && change.to !== DONE).length,
    attempts: own.filter(isExecutorAttempt).length,
    costUsd: sum(own.map(run => run.costUsd ?? 0)),
  };
}

/** The acceptance figures of a run: tasks that started, were accepted, passed first time, and the returns. */
export function summarizeAcceptance(runs, events) {
  const tasks = [...groupChanges(events)]
    .map(([taskId, changes]) => summarizeTask(taskId, changes, runs))
    .filter(task => task.attempts > 0);
  const accepted = tasks.filter(task => task.accepted);
  const returns = tasks.flatMap(task => task.returns);
  return {
    started: tasks.length,
    accepted: accepted.length,
    firstPass: accepted.filter(task => task.returns.length === 0).length,
    firstPassOfAgent: accepted.filter(task => !task.returns.includes('agent')).length,
    costPerAccepted: accepted.length ? sum(runs.map(run => run.costUsd ?? 0)) / accepted.length : 0,
    meanCostOfAccepted: mean(accepted.map(task => task.costUsd)),
    meanAttempts: mean(accepted.map(task => task.attempts)),
    escaped: sum(accepted.map(task => task.escaped)),
    returns: returns.length,
    returnsBySource: Object.fromEntries(
      SOURCES.map(source => [source, returns.filter(item => item === source).length])
    ),
  };
}

const formatUsd = value => `$${value.toFixed(2)}`;

/** The same figures as lines of the metrics report. */
export function describeAcceptance(runs, events) {
  const figures = summarizeAcceptance(runs, events);
  const { accepted, returns, returnsBySource } = figures;
  const notAgent = returns - returnsBySource.agent;
  return [
    `- accepted (DONE): ${formatShare(accepted, figures.started)} started tasks`,
    `- first-pass acceptance: ${formatShare(figures.firstPass, accepted)} without any return; ${formatShare(figures.firstPassOfAgent, accepted)} without a return of the agent's own`,
    `- cost per accepted task: ${formatUsd(figures.costPerAccepted)} (all spend / accepted); an accepted task itself: ${formatUsd(figures.meanCostOfAccepted)}`,
    `- mean executor runs to an accepted task: ${figures.meanAttempts.toFixed(1)}`,
    `- returns (REWORK and BLOCKED) by source: ${SOURCES.map(source => `${source} ${returnsBySource[source]}`).join(', ')}; not the agent's: ${formatShare(notAgent, returns)}`,
    `- defects found after DONE (escaped): ${figures.escaped}`,
  ].join('\n');
}
