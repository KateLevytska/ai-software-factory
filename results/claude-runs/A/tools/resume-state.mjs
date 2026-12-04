#!/usr/bin/env node
// Where an interrupted run stands, read from its own artifacts (timeline and session logs), so even a run started
// before this file existed can be continued. Prints shell assignments for run.sh:
//   eval "$(node tools/resume-state.mjs <run dir>)"
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RUN = process.argv[2];
const LOGS = join(RUN, 'logs');
const lines = readFileSync(join(RUN, 'timeline.tsv'), 'utf8').split('\n').filter(Boolean);
// 2026-11-25T13:19:41+0200 → a Date (JavaScript wants +02:00).
const toTime = (stamp) => Date.parse(stamp.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
const quote = (value) => `'${String(value).replaceAll("'", "'\\''")}'`;

const entries = lines.map((line) => {
  const [stamp, ...rest] = line.split('\t');
  return { time: toTime(stamp), text: rest.join('\t') };
});
const product = entries.map((e) => /^product (.+?), ports /.exec(e.text)?.[1]).find(Boolean);
const startCommit = entries.map((e) => /^start commit ([0-9a-f]{7,40})$/.exec(e.text)?.[1]).find(Boolean);
if (!product || !startCommit) throw new Error(`${RUN}: no product or start commit in the timeline`);

const sessionLogs = existsSync(LOGS)
  ? readdirSync(LOGS)
      .map((name) => Number(/^session-(\d+)\.jsonl$/.exec(name)?.[1]))
      .filter((index) => Number.isInteger(index))
      .sort((a, b) => a - b)
  : [];
if (sessionLogs.length === 0) throw new Error(`${RUN}: no session has started, start a new run instead`);

let usedMs = 0;
for (const index of sessionLogs) {
  const start = entries.find((e) => e.text === `session ${index} start`)?.time;
  const end = entries.find((e) => e.text.startsWith(`session ${index} end`))?.time;
  const lastWrite = statSync(join(LOGS, `session-${index}.jsonl`)).mtimeMs;
  if (start) usedMs += Math.max(0, (end ?? lastWrite) - start);
}
const lastIndex = sessionLogs.at(-1);
const sessionId = readFileSync(join(LOGS, `session-${lastIndex}.jsonl`), 'utf8')
  .split('\n')
  .map((line) => {
    try {
      return JSON.parse(line).session_id;
    } catch {
      return undefined;
    }
  })
  .find(Boolean);
if (!sessionId) throw new Error(`${RUN}: the last session log has no session id`);
const resumesUsed = entries.filter((e) => e.text.startsWith('resume for failing checks')).length;

process.stdout.write(
  [
    `PRODUCT=${quote(product)}`,
    `START_COMMIT=${quote(startCommit)}`,
    `SESSION_ID=${quote(sessionId)}`,
    `NEXT_INDEX=${lastIndex + 1}`,
    `USED_SECONDS=${Math.round(usedMs / 1000)}`,
    `RESUMES_USED=${resumesUsed}`,
  ].join('\n') + '\n'
);
