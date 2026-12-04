#!/usr/bin/env node
// Readable view of a running mode-A/A+D run: the timeline, the last checks, the agent's latest steps and commits.
//   node tools/watch.mjs <run dir> [<product repo>]
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [RUN, PRODUCT] = process.argv.slice(2);
const LAST_STEPS = 15;
const LAST_TIMELINE = 12;
const TEXT_WIDTH = 140;

const short = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, TEXT_WIDTH);
const lines = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);

function describeStep(event) {
  if (event.type !== 'assistant') return [];
  return (event.message?.content ?? []).flatMap((part) => {
    if (part.type === 'text') return [`  💬 ${short(part.text)}`];
    if (part.type !== 'tool_use') return [];
    const input = part.input ?? {};
    const detail = input.command ?? input.file_path ?? input.pattern ?? input.path ?? '';
    return [`  🔧 ${part.name} ${short(detail)}`];
  });
}

function latestSession() {
  const logs = join(RUN, 'logs');
  if (!existsSync(logs)) return null;
  const sessions = readdirSync(logs).filter((name) => /^session-\d+\.jsonl$/.test(name));
  sessions.sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  return sessions.length ? join(logs, sessions.at(-1)) : null;
}

function latestChecks() {
  const logs = join(RUN, 'logs');
  if (!existsSync(logs)) return null;
  const dirs = readdirSync(logs).filter((name) => /^checks-\d+$/.test(name)).sort();
  return dirs.length ? join(logs, dirs.at(-1), 'checks.tsv') : null;
}

const out = [`Run: ${RUN}`, '', '— Timeline —', ...lines(join(RUN, 'timeline.tsv')).slice(-LAST_TIMELINE)];
const checks = latestChecks();
if (checks) out.push('', `— Last checks (${checks.split('/').at(-2)}) —`, ...lines(checks).slice(1));
const session = latestSession();
if (session) {
  const steps = lines(session).flatMap((line) => {
    try {
      return describeStep(JSON.parse(line));
    } catch {
      return [];
    }
  });
  out.push('', `— Agent, ${session.split('/').at(-1)}: ${steps.length} steps, last ${LAST_STEPS} —`, ...steps.slice(-LAST_STEPS));
}
if (PRODUCT && existsSync(join(PRODUCT, '.git'))) {
  const log = execFileSync('git', ['-C', PRODUCT, 'log', '--oneline', '-5'], { encoding: 'utf8' }).trim();
  out.push('', '— Commits of the agent (last 5) —', log);
}
process.stdout.write(`${out.join('\n')}\n`);
