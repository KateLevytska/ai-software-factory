#!/usr/bin/env node
// Runs the orchestrator and takes commands from files, so a run can be managed without its
// terminal (run-6: an assistant that watches the run through the shared folder):
//   FACTORY_PROVIDER=subscription FACTORY_DB=run-6.db node tools/factory-supervisor.mjs [--paused]
// It starts the Factory once the orchestrator is up, unless --paused.
// A command is a JSON file in apps/orchestrator/control/inbox/:
//   { "action": "restart" }   pause, let the runs in progress finish, restart the orchestrator
//                              (new code), then start the Factory again if it was running
//   { "action": "request", "method": "POST", "path": "/api/factory/start", "body": {…} }
// The command moves to control/done/ with its answer next to it (<name>.result.json). The
// orchestrator's output goes to the terminal and to control/orchestrator.log.
import { spawn } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ORCHESTRATOR = join(ROOT, 'apps/orchestrator');
const CONTROL = join(ORCHESTRATOR, 'control');
const INBOX = join(CONTROL, 'inbox');
const DONE = join(CONTROL, 'done');
const LOG = join(CONTROL, 'orchestrator.log');
const STATUS = join(CONTROL, 'status.json');
const API = `http://127.0.0.1:${process.env['PORT'] ?? 4300}`;

const INBOX_POLL_MS = 2_000;
const STATUS_EVERY_MS = 30_000;
const READY_POLL_MS = 1_000;
const READY_TIMEOUT_MS = 120_000;
const IDLE_POLL_MS = 10_000;
const IDLE_TIMEOUT_MS = 45 * 60_000;
const EXIT_TIMEOUT_MS = 30_000;
const RUNNING = 'running';
/** Starts the supervisor without starting the Factory (it stays paused until Start). */
const PAUSED_FLAG = '--paused';
/** A crashed orchestrator starts again after this pause (a crash loop stays slow). */
const CRASH_RESTART_MS = 10_000;
/** The orchestrator's own start command (apps/orchestrator: npm start), run without npm so a signal reaches it. */
const ORCHESTRATOR_ARGS = [
  '--experimental-transform-types',
  '--experimental-sqlite',
  'src/main.ts',
];

let child = null;
/** The supervisor itself stops the orchestrator: its exit is no crash. */
let stoppingOnPurpose = false;
/** When the current orchestrator started: a run still `running` from before it is a stale record. */
let childStartedAt = new Date().toISOString();
let busy = false;

function writeLog(text) {
  appendFileSync(LOG, text);
}

function note(message) {
  const line = `[supervisor ${new Date().toISOString()}] ${message}\n`;
  process.stdout.write(line);
  writeLog(line);
}

function startOrchestrator() {
  childStartedAt = new Date().toISOString();
  // Its own process group: a stop reaches the orchestrator and the dev servers it started.
  child = spawn(process.execPath, ORCHESTRATOR_ARGS, {
    cwd: ORCHESTRATOR,
    env: process.env,
    detached: true,
  });
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', chunk => {
      process.stdout.write(chunk);
      writeLog(chunk.toString());
    });
  const started = child;
  started.on('exit', code => {
    note(`orchestrator exited (${code ?? 'signal'})`);
    if (child === started) child = null;
    if (!stoppingOnPurpose && code !== 0) void restartAfterCrash();
  });
  note(`orchestrator started (pid ${child.pid})`);
}

async function callApi(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  let answer = text;
  try {
    answer = JSON.parse(text);
  } catch {
    // not JSON: kept as text
  }
  return { status: response.status, answer };
}

async function readSnapshot() {
  const { answer } = await callApi('GET', '/api/snapshot');
  return answer;
}

async function waitUntilReady() {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      await readSnapshot();
      return;
    } catch {
      await pause(READY_POLL_MS);
    }
  }
  throw new Error('the orchestrator did not answer after its restart');
}

async function waitUntilNoRuns() {
  const deadline = Date.now() + IDLE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const snapshot = await readSnapshot();
    const active = (snapshot.runs ?? []).filter(
      run => run.status === RUNNING && run.startedAt >= childStartedAt
    );
    if (active.length === 0) return;
    note(`waiting for ${active.map(run => run.id).join(', ')}`);
    await pause(IDLE_POLL_MS);
  }
  throw new Error('runs still in progress after the wait; restart again later');
}

/** A crash (run-6: an illegal transition) takes the Factory down: start it again and go on. */
async function restartAfterCrash() {
  note(`restarting after the crash in ${CRASH_RESTART_MS / 1000} s`);
  await pause(CRASH_RESTART_MS);
  if (child) return;
  startOrchestrator();
  await waitUntilReady();
  await callApi('POST', '/api/factory/start');
  note('the Factory started again after the crash');
}

async function stopOrchestrator() {
  const stopping = child;
  if (!stopping) return;
  stoppingOnPurpose = true;
  const exited = new Promise(resolveExit => stopping.once('exit', resolveExit));
  process.kill(-stopping.pid, 'SIGINT');
  await Promise.race([exited, pause(EXIT_TIMEOUT_MS)]);
  if (child === stopping) process.kill(-stopping.pid, 'SIGKILL');
  stoppingOnPurpose = false;
}

/** Pause, let the runs finish, restart with the new code, and start again if it was running. */
async function restartOrchestrator() {
  if (!child) {
    startOrchestrator();
    await waitUntilReady();
    await callApi('POST', '/api/factory/start');
    return { restarted: true, started: true };
  }
  const wasRunning = Boolean((await readSnapshot()).project?.running);
  await callApi('POST', '/api/factory/pause');
  try {
    await waitUntilNoRuns();
  } catch (error) {
    // A restart that gives up leaves the Factory as it found it (run-6: it stayed paused, so the
    // next restart thought it had been paused on purpose and did not start it again).
    if (wasRunning) await callApi('POST', '/api/factory/start');
    throw error;
  }
  await stopOrchestrator();
  startOrchestrator();
  await waitUntilReady();
  if (wasRunning) await callApi('POST', '/api/factory/start');
  return { restarted: true, started: wasRunning };
}

async function runCommand(command) {
  if (command.action === 'restart') return restartOrchestrator();
  if (command.action === 'request') return callApi(command.method, command.path, command.body);
  throw new Error(`unknown action ${command.action}: use restart or request`);
}

async function processInbox() {
  if (busy) return;
  busy = true;
  try {
    for (const name of readdirSync(INBOX)
      .filter(file => file.endsWith('.json'))
      .sort()) {
      const file = join(INBOX, name);
      let result;
      try {
        const command = JSON.parse(readFileSync(file, 'utf8'));
        note(`command ${name}: ${command.action} ${command.path ?? ''}`);
        result = { ok: true, ...(await runCommand(command)) };
      } catch (error) {
        result = { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
      note(`command ${name}: ${result.ok ? 'done' : `failed: ${result.error}`}`);
      writeFileSync(
        join(DONE, name.replace(/\.json$/, '.result.json')),
        JSON.stringify(result, null, 2)
      );
      renameSync(file, join(DONE, name));
    }
  } finally {
    busy = false;
  }
}

function writeStatus() {
  const status = {
    supervisor: process.pid,
    orchestrator: child?.pid ?? null,
    at: new Date().toISOString(),
  };
  writeFileSync(STATUS, JSON.stringify(status, null, 2));
}

for (const folder of [CONTROL, INBOX, DONE])
  if (!existsSync(folder)) mkdirSync(folder, { recursive: true });
note(`supervising the orchestrator; commands in ${INBOX}`);
startOrchestrator();
// Started to run: the orchestrator comes up paused, so start the Factory (run-6: a restarted
// supervisor left it paused, its old runs looking busy). `--paused` keeps it paused.
if (!process.argv.includes(PAUSED_FLAG))
  void waitUntilReady()
    .then(() => callApi('POST', '/api/factory/start'))
    .then(() => note('the Factory started'))
    .catch(error =>
      note(`the Factory did not start: ${error instanceof Error ? error.message : error}`)
    );
writeStatus();
setInterval(() => void processInbox(), INBOX_POLL_MS);
setInterval(writeStatus, STATUS_EVERY_MS);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    note('stopping');
    void stopOrchestrator().finally(() => process.exit(0));
  });
