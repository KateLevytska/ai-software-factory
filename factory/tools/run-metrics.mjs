#!/usr/bin/env node
// Metrics of one run from its store (FACTORY_DB), for the thesis and for planning the next run:
// runs and cost per role, why tasks went back, what reviewers found (and whether a check should
// have found it), where a person stepped in. Read-only: it never changes the store.
//
//   node --experimental-sqlite tools/run-metrics.mjs apps/orchestrator/run-4.db [more.db …]
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeTasks } from './task-metrics.mjs';
import { describeAcceptance } from './acceptance-metrics.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STACKS = ['angular22-primeng-tailwind', 'fastify-postgres', 'qa-playwright'];
const MS_PER_MINUTE = 60_000;
const CENTS = 2;
const TOP_RULES = 12;

/** Rule ids a check, ESLint or the compiler enforces (enforcement.json of every TS stack). */
function readAutoRules() {
  const auto = new Set();
  for (const stack of STACKS) {
    const file = join(ROOT, 'factory/stacks', stack, 'checks/enforcement.json');
    for (const id of Object.keys(JSON.parse(readFileSync(file, 'utf8')).rules)) auto.add(id);
  }
  return auto;
}

const parseJson = text => JSON.parse(text ?? '{}');
const formatUsd = value => `$${value.toFixed(CENTS)}`;
const countBy = (items, keyOf) =>
  items.reduce(
    (counts, item) => counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1),
    new Map()
  );

/** Experiments of the Agent lab (task ids LAB-nn) are not part of a run's metrics. */
const LAB_TASK = /^LAB-/;
const isBacklogWork = item => !LAB_TASK.test(String(item.taskId ?? ''));

function readStore(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  const runs = db
    .prepare('select doc from runs')
    .all()
    .map(row => parseJson(row.doc));
  const results = db
    .prepare('select doc from results')
    .all()
    .map(row => parseJson(row.doc));
  const events = db
    .prepare('select type, task_id, data from events order by seq')
    .all()
    .map(row => ({ type: row.type, taskId: row.task_id, ...parseJson(row.data) }));
  db.close();
  return {
    runs: runs.filter(isBacklogWork),
    results: results.filter(isBacklogWork),
    events: events.filter(isBacklogWork),
  };
}

function describeRoles(runs) {
  const roles = new Map();
  for (const run of runs) {
    const role = roles.get(run.role) ?? {
      runs: 0,
      succeeded: 0,
      cost: 0,
      ms: 0,
      models: new Set(),
    };
    role.runs++;
    if (run.status === 'succeeded') role.succeeded++;
    role.cost += run.costUsd ?? 0;
    if (run.startedAt && run.endedAt)
      role.ms += Date.parse(run.endedAt) - Date.parse(run.startedAt);
    role.models.add(run.model);
    roles.set(run.role, role);
  }
  const rows = [...roles].map(
    ([name, role]) =>
      `| ${name} | ${[...role.models].join(', ')} | ${role.runs} | ${role.succeeded} | ${formatUsd(role.cost)} | ${Math.round(role.ms / MS_PER_MINUTE)} |`
  );
  const total = runs.reduce((sum, run) => sum + (run.costUsd ?? 0), 0);
  return [
    '| Role | Model | Runs | Succeeded | Cost | Minutes |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    `| **total** | | ${runs.length} | | ${formatUsd(total)} | |`,
  ].join('\n');
}

/** Why a task went back or stopped: the gate or step named first in the reason. */
function classifyReason(reason = '') {
  if (/review/i.test(reason)) return 'review';
  if (/merge/i.test(reason)) return 'merge';
  if (/interrupted|restart/i.test(reason)) return 'restart';
  if (/QA could not|qa|defect/i.test(reason)) return 'qa';
  if (/environment|database|port|provider|limit/i.test(reason)) return 'environment';
  return /^([\w-]+):/.exec(reason)?.[1] ?? 'other';
}

function describeReturns(events) {
  const changes = events.filter(event => event.type === 'task.state_changed');
  const back = changes.filter(change => change.to === 'REWORK' && change.cause !== 'human');
  const blocked = changes.filter(change => change.to === 'BLOCKED');
  const human = events.filter(event => event.type === 'human.decision');
  const list = counts =>
    [...counts]
      .sort((first, second) => second[1] - first[1])
      .map(([key, count]) => `${key} ${count}`)
      .join(', ');
  return [
    `- automatic reworks: ${back.length} (${list(countBy(back, change => classifyReason(change.reason)))})`,
    `- blocked: ${blocked.length} (${list(countBy(blocked, change => classifyReason(change.reason)))})`,
    `- human decisions: ${human.length} (${list(countBy(human, decision => decision.kind))})`,
  ].join('\n');
}

function describeReviews(results, autoRules) {
  const reviews = results.filter(result => result.review);
  const findings = reviews.flatMap(result => result.review.findings ?? []);
  const isAuto = finding => autoRules.has(finding.rule);
  const serious = findings.filter(finding => finding.severity !== 'minor');
  const byRule = countBy(
    serious,
    finding => `${finding.rule ?? '—'}${isAuto(finding) ? ' (auto)' : ''}`
  );
  const top = [...byRule].sort((first, second) => second[1] - first[1]).slice(0, TOP_RULES);
  return [
    `- reviews: ${reviews.length}, findings: ${findings.length} (major or blocking: ${serious.length})`,
    `- major or blocking under an auto rule — a check should have caught it: ${serious.filter(isAuto).length}`,
    `- major or blocking under a review-only rule — only a reviewer catches it: ${serious.filter(finding => !isAuto(finding)).length}`,
    `- by rule: ${top.map(([rule, count]) => `${rule} ${count}`).join(', ')}`,
  ].join('\n');
}

const autoRules = readAutoRules();
for (const file of process.argv.slice(2)) {
  const { runs, results, events } = readStore(resolve(file));
  process.stdout.write(
    [
      `## ${file}`,
      '',
      describeRoles(runs),
      '',
      '### Per-task cost and context',
      describeTasks(runs, events),
      '',
      '### Acceptance',
      describeAcceptance(runs, events),
      '',
      '### Returns and stops',
      describeReturns(events),
      '',
      '### Review findings',
      describeReviews(results, autoRules),
      '',
    ].join('\n') + '\n'
  );
}
