import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { FACTORY_ROOT } from '../factory.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import { ContextBuilder } from '../context/context-builder.ts';
import { AgentRole, GateOutcome } from '../../../../packages/contracts/src/index.ts';
import { AgentStatus, FileChange } from '../runtime/agent-values.ts';
import {
  prepareTaskPreflight,
  checkTaskCandidate,
  selectPreflightGateKinds,
} from './task-preflight.ts';
import { GateKind } from './gate-config.ts';
import type { QualityReport } from './quality-service.ts';
import { AgentPrompt } from '../runtime/claude/agent-prompt.ts';

const task = {
  ...HOTEL_TASKS.find(candidate => candidate.role === AgentRole.FrontendAgent)!,
  domainRules: [],
};
const context = new ContextBuilder({
  factoryRoot: FACTORY_ROOT,
  domain: 'booking',
  project: 'hotel-booking',
  stacks: { [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind' },
}).build(task);
const request = {
  task,
  runId: 'R-preflight',
  role: task.role,
  attempt: 1,
  context,
  feedback: null,
  related: [],
};

test('candidate preflight uses the real per-file coverage gate', async () => {
  const root = mkdtempSync(join(tmpdir(), 'factory-preflight-test-'));
  try {
    mkdirSync(join(root, 'frontend/src/app'), { recursive: true });
    mkdirSync(join(root, 'frontend/coverage'));
    writeFileSync(join(root, 'frontend/src/app/session.ts'), 'export const readSession = () => 1;');
    writeFileSync(
      join(root, 'frontend/coverage/lcov.info'),
      'SF:src/app/session.ts\nLF:1\nLH:0\nend_of_record\n'
    );
    const data = { factoryRoot: FACTORY_ROOT, root, stack: 'angular22-primeng-tailwind', request };
    const result = {
      taskId: task.id,
      runId: request.runId,
      status: AgentStatus.Completed,
      summary: 'candidate',
      changedFiles: [{ path: 'frontend/src/app/session.ts', change: FileChange.Added }],
      acTrace: [],
      // The review rules a completed frontend result reports (frontend io-contract).
      selfCheck: ['FE-UI-05', 'FE-CQ-05', 'FE-TEXT-02', 'FE-TEST-03'].map(gate => ({
        gate,
        outcome: GateOutcome.Skipped,
        detail: 'No screen, shared code, control or spec in this candidate: one session helper.',
      })),
    };
    const commands = Object.fromEntries(
      ['build', 'lint', 'format', 'tests', 'conventions'].map(id => [
        id,
        'node -e "process.exit(0)"',
      ])
    );
    const failed = await checkTaskCandidate(data, result, commands);
    assert.equal(failed.checks.find(check => check.gate === 'coverage-new-files')?.outcome, 'fail');
    writeFileSync(
      join(root, 'frontend/coverage/lcov.info'),
      'SF:src/app/session.ts\nLF:1\nLH:1\nend_of_record\n'
    );
    const fixed = await checkTaskCandidate(data, result, commands);
    assert.equal(fixed.checks.find(check => check.gate === 'coverage-new-files')?.outcome, 'pass');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('preflight is task-specific, available on rework, and removed after use', () => {
  const prepared = prepareTaskPreflight(request, FACTORY_ROOT, tmpdir());
  assert.ok(prepared);
  try {
    assert.equal(JSON.parse(readFileSync(prepared.file, 'utf8')).request.runId, request.runId);
    const prompts = new AgentPrompt({ factoryRoot: FACTORY_ROOT, domain: 'booking' });
    assert.ok(
      prompts
        .buildTaskPrompt(request, {
          writeRoots: ['frontend'],
          productUrls: [],
          preflightCommand: prepared.command,
        })
        .includes(prepared.command)
    );
    assert.ok(prompts.buildResumePrompt(request, prepared.command).includes(prepared.command));
  } finally {
    prepared.dispose();
  }
  assert.equal(existsSync(prepared.file), false);
});

test('the preflight CLI accepts JSON on stdin and returns a failing gate as exit 1', () => {
  const root = mkdtempSync(join(tmpdir(), 'factory-preflight-cli-'));
  mkdirSync(join(root, 'frontend'));
  const prepared = prepareTaskPreflight(request, FACTORY_ROOT, root)!;
  try {
    const output = spawnSync(
      process.execPath,
      [
        '--experimental-transform-types',
        join(FACTORY_ROOT, 'tools/check-task.ts'),
        '--request',
        prepared.file,
      ],
      { input: '{}', encoding: 'utf8' }
    );
    assert.equal(output.status, 1);
    const report = JSON.parse(output.stdout) as QualityReport;
    assert.equal(report.passed, false);
    assert.equal(
      report.checks.find((check: { gate: string }) => check.gate === 'output-contract')?.outcome,
      'fail'
    );
  } finally {
    prepared.dispose();
    rmSync(root, { recursive: true, force: true });
  }
});

test("QA's preflight leaves the suites to the Factory; an executor's runs every gate (run-12)", () => {
  const qa = selectPreflightGateKinds(AgentRole.QaAgent);
  assert.equal(qa.includes(GateKind.Suite), false, 'the whole suite runs once, after the QA run');
  assert.equal(qa.includes(GateKind.Defects), false, 'it reads the suite result');
  for (const kind of [GateKind.Schema, GateKind.Command, GateKind.Trace, GateKind.Diff])
    assert.ok(qa.includes(kind), `${kind} stays`);
  assert.ok(selectPreflightGateKinds(AgentRole.BackendAgent).includes(GateKind.Suite));
});
