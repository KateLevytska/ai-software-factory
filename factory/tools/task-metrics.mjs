// Read-only, per-task totals across execution, QA and review runs recorded under the task id.
const MINUTE_MS = 60_000;
const READING_TOOLS = new Set(['Read', 'Glob', 'Grep']);

export function summarizeTasks(runs, events) {
  const tasks = new Map();
  for (const run of runs) {
    const task = tasks.get(run.taskId) ?? {
      id: run.taskId,
      runs: 0,
      cost: 0,
      agentMs: 0,
      start: Infinity,
      end: -Infinity,
      readCalls: 0,
      denied: 0,
      reworks: 0,
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      promptTokens: 0,
      measuredPrompts: 0,
    };
    task.runs++;
    task.cost += run.costUsd ?? 0;
    const start = Date.parse(run.startedAt),
      end = Date.parse(run.endedAt);
    if (Number.isFinite(start)) task.start = Math.min(task.start, start);
    if (Number.isFinite(end)) task.end = Math.max(task.end, end);
    if (Number.isFinite(start) && Number.isFinite(end)) task.agentMs += Math.max(0, end - start);
    for (const key of ['input', 'output', 'cacheRead', 'cacheWrite'])
      task[key] += run.usage?.[key] ?? 0;
    if (run.promptTokens) {
      task.promptTokens += run.promptTokens.system + run.promptTokens.task;
      task.measuredPrompts++;
    }
    tasks.set(run.taskId, task);
  }
  for (const event of events) {
    const task = tasks.get(event.taskId);
    if (!task) continue;
    if (event.type === 'run.tool_call' && READING_TOOLS.has(event.tool)) task.readCalls++;
    if (event.type === 'run.tool_result' && event.outcome === 'denied') task.denied++;
    if (event.type === 'task.state_changed' && event.to === 'REWORK') task.reworks++;
  }
  return [...tasks.values()].sort((a, b) => b.cost - a.cost);
}

export function describeTasks(runs, events) {
  const rows = summarizeTasks(runs, events).map(task => {
    const elapsed =
      Number.isFinite(task.start) && Number.isFinite(task.end)
        ? Math.max(0, task.end - task.start) / MINUTE_MS
        : null;
    const prompt = task.measuredPrompts
      ? `~${Math.round(task.promptTokens / task.measuredPrompts)}`
      : '—';
    return `| ${task.id} | ${task.runs} | ${task.reworks} | $${task.cost.toFixed(2)} | ${(task.agentMs / MINUTE_MS).toFixed(1)} | ${elapsed === null ? '—' : elapsed.toFixed(1)} | ${task.readCalls} | ${task.denied} | ${prompt} | ${task.cacheRead} |`;
  });
  return [
    '| Task | Runs | Reworks | Cost | Agent min | Elapsed min | Read/Glob/Grep | Denied | Mean prompt estimate | Cache-read tokens |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
    'All roles under each task id are included. Shared QA journeys remain their own task; their cost is not duplicated across verified tasks.',
    'Agent minutes sum completed runs (parallel work can overlap); elapsed minutes include waits between the first start and latest finish. Active runs are not given an invented end time.',
    'Prompt estimates use characters/4 and exclude the SDK preset/tool schemas; older runs show —. Recorded cost includes cache reads/writes and is an API-price equivalent for subscriptions. Read/Glob/Grep counts omit reads inside Bash.',
  ].join('\n');
}
