// Merge conflicts resolved on the task's branch by the owners of the files (run-4, case 20),
// on a real git repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AgentRole } from '../../../../packages/contracts/src/index.ts';
import { buildBranchName, GitWorktrees } from '../runtime/worktrees.ts';
import { groupByOwner, resolveConflicts } from './conflict-resolution.ts';

const OWNERS = { qa: AgentRole.QaAgent, frontend: AgentRole.FrontendAgent };
const F01 = { id: 'F-01', title: 'Shell' };
const B02 = { id: 'B-02', title: 'Sessions' };

/** main with qa/support/dates.ts written by F-01, and B-02's branch that wrote its own. */
async function buildConflict(): Promise<{
  dir: string;
  repo: string;
  wt: GitWorktrees;
  root: string;
}> {
  const dir = mkdtempSync(join(tmpdir(), 'factory-merge-'));
  const repo = join(dir, 'app');
  mkdirSync(join(repo, 'qa', 'support'), { recursive: true });
  writeFileSync(join(repo, 'README.md'), 'app\n');
  writeFileSync(join(repo, 'qa', 'support', 'problems.ts'), 'export const PROBLEM = 1;\n');
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
      cwd: repo,
      stdio: 'ignore',
    });
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-q', '-m', 'skeleton');
  const wt = new GitWorktrees({ repoRoot: repo });
  const shell = wt.prepare(F01);
  const sessions = wt.prepare(B02);
  writeFileSync(join(shell.root, 'qa', 'support', 'dates.ts'), 'export const lateEvening = 1;\n');
  wt.commit(shell.root, 'F-01 QA');
  writeFileSync(join(sessions.root, 'qa', 'support', 'dates.ts'), 'export const addMinutes = 2;\n');
  wt.commit(sessions.root, 'B-02 QA');
  assert.ok((await wt.merge(buildBranchName(F01), 'Merge F-01')).ok);
  const conflict = await wt.merge(buildBranchName(B02), 'Merge B-02');
  assert.deepEqual(conflict.ok ? [] : conflict.conflicts, ['qa/support/dates.ts']);
  return { dir, repo, wt, root: sessions.root };
}

test("conflicted files go to the executor that owns their folder; others are a person's", () => {
  const grouped = groupByOwner(
    ['qa/support/dates.ts', 'frontend/a.ts', 'qa/b.ts', 'docs/x.md'],
    OWNERS
  );
  assert.deepEqual(Object.fromEntries(grouped.byRole), {
    [AgentRole.QaAgent]: ['qa/support/dates.ts', 'qa/b.ts'],
    [AgentRole.FrontendAgent]: ['frontend/a.ts'],
  });
  assert.deepEqual(grouped.unowned, ['docs/x.md']);
});

test('the owner resolves the conflict on the branch; the Factory commits it and the branch merges', async () => {
  const { dir, repo, wt, root } = await buildConflict();
  try {
    const asked: string[] = [];
    const outcome = await resolveConflicts({ root }, 'B-02: merge main', {
      worktrees: wt,
      layerOwners: OWNERS,
      resolve: async (role, files) => {
        asked.push(`${role}:${files.join(',')}`);
        writeFileSync(
          join(root, 'qa', 'support', 'dates.ts'),
          'export const lateEvening = 1;\nexport const addMinutes = 2;\n'
        );
      },
    });
    assert.deepEqual(outcome, { ok: true });
    assert.deepEqual(asked, [`${AgentRole.QaAgent}:qa/support/dates.ts`]);
    assert.ok((await wt.merge(buildBranchName(B02), 'Merge B-02')).ok);
    assert.equal(
      readFileSync(join(repo, 'qa', 'support', 'dates.ts'), 'utf8'),
      'export const lateEvening = 1;\nexport const addMinutes = 2;\n'
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('markers left by the owner, or files nobody owns, end the merge unchanged with the reason', async () => {
  const { dir, wt, root } = await buildConflict();
  try {
    const left = await resolveConflicts({ root }, 'B-02: merge main', {
      worktrees: wt,
      layerOwners: OWNERS,
      resolve: async () => undefined,
    });
    assert.deepEqual(left, {
      ok: false,
      reason: 'merge conflict not resolved: markers left in qa/support/dates.ts',
    });
    assert.deepEqual(wt.listConflicts(root), [], 'the merge was ended');
    assert.equal(
      readFileSync(join(root, 'qa', 'support', 'dates.ts'), 'utf8'),
      'export const addMinutes = 2;\n'
    );

    const unowned = await resolveConflicts({ root }, 'B-02: merge main', {
      worktrees: wt,
      layerOwners: {},
      resolve: async () => assert.fail('nobody owns qa/ here'),
    });
    assert.match(unowned.ok ? '' : unowned.reason, /which no executor owns: a person resolves it/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the Factory checks the merged branch: a failing check goes back to the owner, the resolution stays (run-6)', async () => {
  const { dir, wt, root } = await buildConflict();
  try {
    const checked: string[] = [];
    const outcome = await resolveConflicts({ root }, 'B-02: merge main', {
      worktrees: wt,
      layerOwners: OWNERS,
      resolve: async () =>
        writeFileSync(
          join(root, 'qa', 'support', 'dates.ts'),
          'export const lateEvening = 1;\nexport const addMinutes = 2;\n'
        ),
      check: async roles => {
        checked.push(...roles);
        return 'lint:support/dates.ts 2:1 duplicate export';
      },
    });
    assert.deepEqual(checked, [AgentRole.QaAgent], 'the owners of the conflicted files');
    assert.deepEqual(outcome, {
      ok: false,
      reason: 'the checks fail on the merged branch: lint:support/dates.ts 2:1 duplicate export',
      files: ['qa/support/dates.ts'],
    });
    assert.deepEqual(wt.listConflicts(root), [], 'the resolution is committed, not thrown away');
    assert.match(readFileSync(join(root, 'qa', 'support', 'dates.ts'), 'utf8'), /addMinutes/);

    const passing = await resolveConflicts({ root }, 'B-02: merge main', {
      worktrees: wt,
      layerOwners: OWNERS,
      resolve: async () => assert.fail('nothing conflicts any more'),
      check: async () => null,
    });
    assert.deepEqual(passing, { ok: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a failing check on the merged branch is repaired once by its owner in the merge, not by a new cycle (run-8, G01)', async () => {
  const { dir, wt, root } = await buildConflict();
  try {
    const repairs: string[] = [];
    let checks = 0;
    const outcome = await resolveConflicts({ root }, 'B-02: merge main', {
      worktrees: wt,
      layerOwners: OWNERS,
      resolve: async () =>
        writeFileSync(
          join(root, 'qa', 'support', 'dates.ts'),
          'export const lateEvening = 1;\nexport const addMinutes = 2;\n'
        ),
      check: async () => {
        checks += 1;
        return checks === 1 ? 'conventions: QA-CQ-11 lateEvening repeats support/dates.ts' : null;
      },
      repair: async (role, failure) => {
        repairs.push(`${role}: ${failure}`);
        writeFileSync(join(root, 'qa', 'support', 'dates.ts'), 'export const lateEvening = 1;\n');
      },
    });
    assert.deepEqual(outcome, { ok: true });
    assert.deepEqual(repairs, [
      `${AgentRole.QaAgent}: conventions: QA-CQ-11 lateEvening repeats support/dates.ts`,
    ]);
    assert.equal(checks, 2, 'checked again after the repair');
    assert.deepEqual(wt.listConflicts(root), []);
    assert.equal(
      readFileSync(join(root, 'qa', 'support', 'dates.ts'), 'utf8'),
      'export const lateEvening = 1;\n',
      'the repair is committed on the branch'
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a repair that does not fix the check ends the merge with the failure, after one try', async () => {
  const { dir, wt, root } = await buildConflict();
  try {
    let repairs = 0;
    const outcome = await resolveConflicts({ root }, 'B-02: merge main', {
      worktrees: wt,
      layerOwners: OWNERS,
      resolve: async () =>
        writeFileSync(join(root, 'qa', 'support', 'dates.ts'), 'export const both = 1;\n'),
      check: async () => 'lint: still broken',
      repair: async () => {
        repairs += 1;
      },
    });
    assert.equal(repairs, 1);
    assert.deepEqual(outcome, {
      ok: false,
      reason: 'the checks fail on the merged branch: lint: still broken',
      files: ['qa/support/dates.ts'],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
