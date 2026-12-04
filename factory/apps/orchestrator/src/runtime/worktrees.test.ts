// A branch and worktree per task on a real git repository: shared dependencies,
// a commit per run, merges into main, a conflict resolved on the branch (run-4, case 20).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildBranchName, GitWorktrees } from './worktrees.ts';
import { GitHubPullRequests, LocalPullRequests } from './pull-requests.ts';
import { ApiTypes } from './api-types.ts';
import { PullRequestState } from '../../../../packages/contracts/src/index.ts';

function repository(): { dir: string; repo: string } {
  const dir = mkdtempSync(join(tmpdir(), 'factory-wt-'));
  const repo = join(dir, 'hotel app');
  mkdirSync(join(repo, 'backend', 'node_modules', 'fastify'), { recursive: true });
  writeFileSync(join(repo, '.gitignore'), 'node_modules/\n.env\ndist/\n');
  writeFileSync(join(repo, 'backend', 'app.ts'), 'export const routes = [];\n');
  writeFileSync(
    join(repo, 'backend', '.env'),
    'DATABASE_URL=postgres://local/hotel\nTEST_DATABASE_URL=postgres://p:p@localhost:5432/hotel_test\n'
  );
  mkdirSync(join(repo, 'backend', 'scripts'));
  writeFileSync(join(repo, 'backend', 'scripts', 'test-database.ts'), 'export {};\n');
  mkdirSync(join(repo, 'backend', 'dist'));
  writeFileSync(join(repo, 'backend', 'dist', 'app.js'), 'built');
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
      cwd: repo,
      stdio: 'ignore',
    });
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-q', '-m', 'skeleton');
  return { dir, repo };
}

const log = (repo: string, ...args: string[]) =>
  execFileSync('git', ['log', '--format=%s', ...args], { cwd: repo, encoding: 'utf8' })
    .trim()
    .split('\n');

test('a task works on its own branch and worktree; dependencies and local config are shared, build output is not', () => {
  const { dir, repo } = repository();
  try {
    const wt = new GitWorktrees({ repoRoot: repo });
    const task = { id: 'B-05', title: 'Book a stay without overlaps' };
    assert.equal(buildBranchName(task), 'task/b-05-book-a-stay-without-overlaps');
    const ws = wt.prepare(task);
    assert.equal(ws.root, join(dir, '.worktrees', 'hotel app', 'B-05'));
    assert.ok(
      lstatSync(join(ws.root, 'backend', 'node_modules')).isSymbolicLink(),
      'node_modules is linked, not copied'
    );
    assert.equal(
      readFileSync(join(ws.root, 'backend', '.env'), 'utf8'),
      'DATABASE_URL=postgres://local/hotel\nTEST_DATABASE_URL=postgres://p:p@localhost:5432/hotel_test_b_05\n',
      'local config is copied; the task gets its own test database'
    );
    assert.ok(!existsSync(join(ws.root, 'backend', 'dist')), 'build output is not shared');

    writeFileSync(join(ws.root, 'backend', 'bookings.ts'), 'export const book = () => 201;\n');
    const head = wt.commit(ws.root, 'B-05: Book a stay\n\nRun: R-B-05-1');
    assert.ok(head && head !== ws.base);
    assert.deepEqual(
      wt.readChanges(ws.root, ws.base!)?.files.map(file => file.path),
      ['backend/bookings.ts']
    );
    const status = execFileSync('git', ['status', '--porcelain'], {
      cwd: ws.root,
      encoding: 'utf8',
    });
    assert.equal(status, '', 'the linked node_modules and the copied .env are never committed');

    const again = wt.prepare(task);
    assert.equal(again.root, ws.root, 'the next run of the task continues in the same worktree');
    assert.equal(again.base, head);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('merges into main one at a time; a later task starts from the merged main; a conflict stays on the branch to resolve', async () => {
  const { dir, repo } = repository();
  try {
    const wt = new GitWorktrees({ repoRoot: repo });
    const prepare = wt.prepare({ id: 'B-01', title: 'Schema' });
    const workspace = wt.prepare({ id: 'F-01', title: 'Theme' });
    writeFileSync(join(prepare.root, 'backend', 'app.ts'), 'export const routes = ["rooms"];\n');
    wt.commit(prepare.root, 'B-01: Schema');
    mkdirSync(join(workspace.root, 'frontend'), { recursive: true });
    writeFileSync(join(workspace.root, 'frontend', 'theme.css'), ':root{}\n');
    wt.commit(workspace.root, 'F-01: Theme');
    const [ma, mb] = await Promise.all([
      wt.merge(buildBranchName({ id: 'B-01', title: 'Schema' }), 'Merge B-01'),
      wt.merge(buildBranchName({ id: 'F-01', title: 'Theme' }), 'Merge F-01'),
    ]);
    assert.ok(ma.ok && mb.ok);
    assert.deepEqual(ma.ok ? ma.layers : [], ['backend']);
    assert.deepEqual(mb.ok ? mb.layers : [], ['frontend']);
    assert.deepEqual(log(repo, '--first-parent').slice(0, 2), ['Merge F-01', 'Merge B-01']);

    // B-02 starts from main with both merged.
    const prepared = wt.prepare({ id: 'B-02', title: 'Bookings' });
    assert.ok(existsSync(join(prepared.root, 'frontend', 'theme.css')));
    // A rework of B-01 meanwhile conflicts with what B-02 merged.
    writeFileSync(
      join(prepared.root, 'backend', 'app.ts'),
      'export const routes = ["rooms", "bookings"];\n'
    );
    wt.commit(prepared.root, 'B-02: Bookings');
    assert.ok(
      (await wt.merge(buildBranchName({ id: 'B-02', title: 'Bookings' }), 'Merge B-02')).ok
    );
    writeFileSync(
      join(prepare.root, 'backend', 'app.ts'),
      'export const routes = ["rooms", "health"];\n'
    );
    wt.commit(prepare.root, 'B-01: health');
    const conflict = await wt.merge(
      buildBranchName({ id: 'B-01', title: 'Schema' }),
      'Merge B-01 again'
    );
    assert.deepEqual(conflict, {
      ok: false,
      reason: 'merge conflict with main in backend/app.ts',
      conflicts: ['backend/app.ts'],
    });
    assert.equal(
      execFileSync('git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' }),
      '',
      'main stays clean'
    );

    // The next run of B-01 keeps its work: main is merged in and the markers wait for the agent.
    const redo = wt.prepare({ id: 'B-01', title: 'Schema' });
    assert.match(redo.note ?? '', /these files conflict: backend\/app\.ts/);
    assert.deepEqual(wt.findConflictMarkers(redo.root), ['backend/app.ts']);
    const marked = readFileSync(join(redo.root, 'backend', 'app.ts'), 'utf8');
    assert.match(
      marked,
      /"health"[\s\S]*"bookings"|"bookings"[\s\S]*"health"/,
      'both sides are there'
    );
    writeFileSync(
      join(redo.root, 'backend', 'app.ts'),
      'export const routes = ["rooms", "bookings", "health"];\n'
    );
    assert.deepEqual(wt.findConflictMarkers(redo.root), []);
    wt.commit(redo.root, 'B-01: merge main');
    const again = await wt.merge(
      buildBranchName({ id: 'B-01', title: 'Schema' }),
      'Merge B-01 again'
    );
    assert.ok(again.ok, 'the resolved branch merges');
    assert.equal(
      readFileSync(join(repo, 'backend', 'app.ts'), 'utf8'),
      'export const routes = ["rooms", "bookings", "health"];\n'
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pull requests: GitHub when origin is GitHub and gh is signed in; otherwise local records', async () => {
  const calls: string[] = [];
  const errors: string[] = [];
  const run = async (command: string, args: readonly string[]) => {
    calls.push(`${command} ${args.join(' ')}`);
    if (command === 'git' && args[0] === 'remote')
      return { ok: true, out: 'git@github.com:kate/hotel-booking-app.git' };
    if (command === 'gh' && args[0] === 'pr' && args[1] === 'create')
      return { ok: true, out: 'https://github.com/kate/hotel-booking-app/pull/7' };
    return { ok: true, out: '' };
  };
  const host = await GitHubPullRequests.detect('/repo', text => errors.push(text), run);
  assert.equal(host.mode, 'github');
  assert.equal(host.url, 'https://github.com/kate/hotel-booking-app');
  const pr = await host.publish(
    { branch: 'task/b-05-book', state: PullRequestState.Local },
    'B-05 · Book a stay',
    'body'
  );
  assert.deepEqual(pr, {
    branch: 'task/b-05-book',
    state: 'open',
    url: 'https://github.com/kate/hotel-booking-app/pull/7',
    number: 7,
  });
  await host.comment(pr, 'Review: approved');
  const merged = await host.recordMerge(pr);
  assert.equal(merged.state, 'merged');
  assert.deepEqual(calls.slice(2), [
    'git push --force-with-lease -u origin task/b-05-book:task/b-05-book',
    'gh pr create --base main --head task/b-05-book --title B-05 · Book a stay --body body',
    'gh pr comment 7 --body Review: approved',
    'git push origin main',
  ]);

  const signedOut = await GitHubPullRequests.detect(
    '/repo',
    text => errors.push(text),
    async (command, args) =>
      command === 'gh' ? { ok: false, out: 'not logged in' } : run(command, args)
  );
  assert.ok(signedOut instanceof LocalPullRequests);
  assert.match(errors.at(-1) ?? '', /gh auth login/);
  const local = await GitHubPullRequests.detect(
    '/repo',
    () => undefined,
    async () => ({ ok: false, out: 'no remote' })
  );
  assert.equal(local.mode, 'local');
});

test('API types: the Factory generates them in main when the contract is new or changed, and commits them', async () => {
  const { dir, repo } = repository();
  try {
    const wt = new GitWorktrees({ repoRoot: repo });
    mkdirSync(join(repo, 'frontend'), { recursive: true });
    const commands: string[] = [];
    const types = new ApiTypes({
      repoRoot: repo,
      layerRoot: join(repo, 'frontend'),
      contract: join(repo, 'contracts', 'openapi.yaml'),
      command:
        "npx -y openapi-typescript@7.13.0 '../contracts/openapi.yaml' -o src/app/shared/api/generated/schema.ts",
      worktrees: wt,
      run: async (command, cwd) => {
        commands.push(command);
        mkdirSync(join(cwd, 'src/app/shared/api/generated'), { recursive: true });
        writeFileSync(
          join(cwd, 'src/app/shared/api/generated/schema.ts'),
          '/** This file was auto-generated by openapi-typescript. */\nexport interface paths {}\n'
        );
        return { ok: true, out: '' };
      },
    });
    assert.equal(types.output, 'frontend/src/app/shared/api/generated/schema.ts');
    assert.equal(await types.refresh(), null, 'no contract yet');
    mkdirSync(join(repo, 'contracts'));
    writeFileSync(join(repo, 'contracts', 'openapi.yaml'), 'openapi: 3.1.0\n');
    const outcome = await types.refresh();
    assert.ok(outcome && 'file' in outcome && outcome.head);
    assert.deepEqual(log(repo).slice(0, 1), ['Generate API types from contracts/openapi.yaml']);
    assert.equal(await types.refresh(), null, 'up to date');
    assert.equal(commands.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('what a run that did not finish left uncommitted is committed as WIP and the next run is told (run-4, case 14)', () => {
  const { dir, repo } = repository();
  try {
    const wt = new GitWorktrees({ repoRoot: repo });
    const task = { id: 'B-02', title: 'Sessions' };
    const first = wt.prepare(task);
    assert.equal(first.note, null, 'a clean worktree says nothing');
    writeFileSync(join(first.root, 'backend', 'sessions.ts'), 'export const ttl = 1;\n');
    const next = wt.prepare(task);
    assert.match(
      next.note ?? '',
      /^A run that did not finish left 1 changed file\(s\); they are committed as WIP/
    );
    assert.equal(log(next.root, '-1')[0], 'WIP B-02: changes of a run that did not finish');
    const status = execFileSync('git', ['status', '--porcelain'], {
      cwd: next.root,
      encoding: 'utf8',
    });
    assert.equal(status, '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an Agent lab branch can start from the skeleton, stay off main and diff from its own base', () => {
  const { dir, repo } = repository();
  try {
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
        cwd: repo,
        stdio: 'ignore',
      });
    mkdirSync(join(repo, 'docs'));
    writeFileSync(join(repo, 'docs', 'specification.md'), '# Spec\n');
    writeFileSync(join(repo, 'backend', 'feature.ts'), 'export const feature = 1;\n');
    git('add', '.');
    git('commit', '-q', '-m', 'feature on main');
    const wt = new GitWorktrees({ repoRoot: repo });
    const root = wt.findRootCommit();
    const task = { id: 'LAB-01', title: 'Sign-in page' };
    const ws = wt.prepare(task, { from: root, followMain: false });
    assert.equal(existsSync(join(ws.root, 'backend', 'feature.ts')), false, 'main is not merged');
    wt.takeFromMain(ws.root, ['docs', 'contracts'], 'approved artifacts');
    assert.equal(readFileSync(join(ws.root, 'docs', 'specification.md'), 'utf8'), '# Spec\n');
    wt.markBranchBase(ws.root);
    writeFileSync(join(ws.root, 'backend', 'page.ts'), 'export const page = 1;\n');
    wt.commit(ws.root, 'the agent');
    assert.deepEqual(wt.listBranchFiles(ws.root), ['backend/page.ts']);
    const again = wt.prepare(task, { from: root, followMain: false });
    assert.equal(existsSync(join(again.root, 'backend', 'feature.ts')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a deleted Agent lab experiment leaves no worktree, branch or half-made folder', () => {
  const { dir, repo } = repository();
  try {
    const wt = new GitWorktrees({ repoRoot: repo });
    const task = { id: 'LAB-01', title: 'Sign-in page' };
    const ws = wt.prepare(task);
    assert.ok(existsSync(join(ws.root, 'backend', 'node_modules')), 'dependencies are linked');
    wt.remove(task);
    assert.equal(existsSync(ws.root), false);
    assert.equal(wt.hasBranch(buildBranchName(task)), false);
    assert.ok(
      existsSync(join(repo, 'backend', 'node_modules', 'fastify')),
      'the linked folder stays'
    );
    const leftover = { id: 'LAB-02', title: 'Registration' };
    mkdirSync(wt.findWorktreePath(leftover), { recursive: true });
    wt.remove(leftover);
    assert.equal(existsSync(wt.findWorktreePath(leftover)), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("API types of an Agent lab branch come from the branch's own contract and are committed there", async () => {
  const { dir, repo } = repository();
  try {
    mkdirSync(join(repo, 'contracts'));
    writeFileSync(join(repo, 'contracts', 'openapi.yaml'), 'openapi: 3.1.0\n');
    const wt = new GitWorktrees({ repoRoot: repo });
    const types = new ApiTypes({
      repoRoot: repo,
      layerRoot: join(repo, 'frontend'),
      contract: join(repo, 'contracts', 'openapi.yaml'),
      command:
        "node gen.mjs '../contracts/openapi.yaml' -o src/app/shared/api/generated/api-models.ts",
      worktrees: wt,
      run: async (_command, cwd) => {
        const contract = readFileSync(join(cwd, '..', 'contracts', 'openapi.yaml'), 'utf8');
        mkdirSync(join(cwd, 'src/app/shared/api/generated'), { recursive: true });
        writeFileSync(join(cwd, 'src/app/shared/api/generated/api-models.ts'), `// ${contract}`);
        return { ok: true, out: '' };
      },
    });
    const ws = wt.prepare(
      { id: 'LAB-01', title: 'Home page' },
      { from: wt.findRootCommit(), followMain: false }
    );
    mkdirSync(join(ws.root, 'contracts'), { recursive: true });
    writeFileSync(join(ws.root, 'contracts', 'openapi.yaml'), 'openapi: 3.1.0 # popular hotels\n');
    wt.commit(ws.root, 'the architect');
    const outcome = await types.refreshIn(ws.root);
    assert.ok(outcome && 'file' in outcome);
    const generated = readFileSync(
      join(ws.root, 'frontend/src/app/shared/api/generated/api-models.ts'),
      'utf8'
    );
    assert.match(generated, /popular hotels/, 'from the branch contract, not main');
    assert.equal(wt.hasChanges(ws.root, outcome.file), false, 'committed on the branch');
    assert.equal(
      existsSync(join(repo, 'frontend/src/app/shared/api/generated/api-models.ts')),
      false
    );
    assert.equal(await types.refreshIn(ws.root), null, 'up to date: nothing to commit');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a task's diff is its own change in rounds: each merge, then the work not merged yet (24.11)", async () => {
  const { dir, repo } = repository();
  try {
    const wt = new GitWorktrees({ repoRoot: repo });
    const task = { id: 'B-01', title: 'Schema' };
    const branch = buildBranchName(task);
    const ws = wt.prepare(task);
    writeFileSync(join(ws.root, 'backend', 'app.ts'), 'export const routes = ["rooms"];\n');
    wt.commit(ws.root, 'B-01: Schema');
    const other = wt.prepare({ id: 'F-01', title: 'Theme' });
    mkdirSync(join(other.root, 'frontend'), { recursive: true });
    writeFileSync(join(other.root, 'frontend', 'theme.css'), ':root{}\n');
    wt.commit(other.root, 'F-01: Theme');
    assert.ok(
      (
        await wt.merge(
          buildBranchName({ id: 'F-01', title: 'Theme' }),
          'Merge F-01: Theme (R-F-01-1)'
        )
      ).ok
    );

    const open = wt.readTaskRounds('B-01', branch);
    assert.deepEqual(
      open.map(round => round.merge),
      [null],
      'not merged: one open round'
    );
    assert.match(open[0]?.patch ?? '', /\+export const routes = \["rooms"\];/);
    assert.doesNotMatch(open[0]?.patch ?? '', /theme\.css/, 'main moved on: not part of the task');

    assert.ok((await wt.merge(branch, 'Merge B-01: Schema (R-B-01-1)')).ok);
    writeFileSync(
      join(ws.root, 'backend', 'app.ts'),
      'export const routes = ["rooms", "health"];\n'
    );
    wt.commit(ws.root, 'B-01: health');
    const rounds = wt.readTaskRounds('B-01', branch);
    assert.deepEqual(
      rounds.map(round => `${round.runId}:${round.merge === null ? 'open' : 'merged'}`),
      ['R-B-01-1:merged', 'null:open']
    );
    assert.doesNotMatch(rounds[0]?.patch ?? '', /theme\.css/, 'merged: still only its own change');
    assert.match(rounds[1]?.patch ?? '', /\+export const routes = \["rooms", "health"\];/);
    assert.deepEqual(wt.readTaskRounds('B-09', 'no-such-branch'), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a task copy left by another repository is moved aside and the task starts fresh (run-9)', () => {
  const { dir, repo } = repository();
  try {
    const wt = new GitWorktrees({ repoRoot: repo });
    const task = { id: 'P-01', title: 'Product specification' };
    const stale = join(dir, '.worktrees', 'hotel app', 'P-01');
    mkdirSync(stale, { recursive: true });
    writeFileSync(
      join(stale, '.git'),
      `gitdir: ${join(dir, 'old app', '.git', 'worktrees', 'P-01')}\n`
    );
    writeFileSync(join(stale, 'spec.md'), 'the old run');
    const ws = wt.prepare(task);
    assert.equal(ws.root, stale);
    assert.ok(!existsSync(join(ws.root, 'spec.md')), 'the old run’s files are not reused');
    assert.match(ws.note ?? '', /moved aside/);
    assert.equal(log(repo, 'main').length, 1);
    const again = wt.prepare(task);
    assert.doesNotMatch(again.note ?? '', /moved aside/, 'its own copy is reused');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('conflict markers left in a file of the merge are found on the disk, whatever git grep sees (run-11, F-18)', () => {
  const { dir, repo } = repository();
  try {
    const wt = new GitWorktrees({ repoRoot: repo });
    writeFileSync(
      join(repo, 'ui-text.constants.ts'),
      "<<<<<<< HEAD\nexport const A = 'a';\n=======\nexport const A = 'b';\n>>>>>>> main\n"
    );
    assert.deepEqual(wt.findConflictMarkers(repo, ['ui-text.constants.ts']), [
      'ui-text.constants.ts',
    ]);
    writeFileSync(join(repo, 'ui-text.constants.ts'), "export const A = 'a';\n");
    assert.deepEqual(wt.findConflictMarkers(repo, ['ui-text.constants.ts']), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
