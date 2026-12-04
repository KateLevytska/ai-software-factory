// Isolation per task (thesis 3.2, 3.3.2): every task works on its own branch in
// its own git worktree, so agents of different roles run at the same time without
// seeing each other's unfinished changes. The branch is committed after each run
// and merged into main once the run passed its checks (and review); the next
// task starts from the merged main. Dependencies (node_modules) and local config
// files that git ignores (.env, license keys) are shared with the main working
// tree by link or copy: they are the same for every task.
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { RunChanges, Task } from '../../../../packages/contracts/src/index.ts';
import { GitRepository } from './repository.ts';

const GIT_OUTPUT_BYTES = 33_554_432; // 32 MiB
/** Characters of a task title in its branch name. */
const BRANCH_SLUG_LENGTH = 40;
/** A short, unique suffix: the time in base 36. */
const MESSAGE_LENGTH = 400;
/** Characters of a commit id an agent reads. */
const SHORT_REVISION = 8;
/** Git config key of a branch's own base revision (Agent lab branches off the skeleton or an experiment). */
const BASE_CONFIG_KEY = 'factoryBase';

/** Where a new branch starts and whether it takes main's later work. */
export interface BranchStart {
  readonly from?: string;
  readonly followMain?: boolean;
}

export interface TaskWorkspace {
  /** Root of the task's worktree (a full copy of the product repository). */
  readonly root: string;
  readonly branch: string;
  /** Commit the run starts from. */
  readonly base: string | null;
  /** Said to the agent before it starts: main conflicted with its branch, and where to resolve it. */
  readonly note: string | null;
}

export type MergeOutcome =
  | {
      readonly ok: true;
      readonly head: string;
      readonly layers: readonly string[];
      /** The repository paths the merge changed. */
      readonly files: readonly string[];
    }
  | { readonly ok: false; readonly reason: string; readonly conflicts?: readonly string[] };

/** main merged into a task's branch: done, conflicted files left with markers, or failed outright. */
export interface BranchUpdate {
  readonly conflicts: readonly string[];
  /** Why git could not merge at all (untracked files in the way, a lock); nothing changed then. */
  readonly error: string | null;
}

/** A line git writes into a conflicted file: `<<<<<<< HEAD`, `>>>>>>> main`. */
const CONFLICT_MARKER = '^(<<<<<<<|>>>>>>>)( |$)';

export interface WorktreeOptions {
  /** The product repository (its main working tree is on `main`). */
  readonly repoRoot: string;
  /** Where task worktrees live; default <repo>/../.worktrees/<repo name>. */
  readonly worktreesRoot?: string;
  readonly mainBranch?: string;
}

const IDENTITY = ['-c', 'user.name=AI Software Factory', '-c', 'user.email=factory@localhost'];
/** Ignored paths that are build output, never shared with a worktree. */
const NOT_SHARED =
  /(^|\/)(dist|\.angular|coverage|reports|test-results|playwright-report|out-tsc)\/?$/;

export const buildBranchName = (task: Pick<Task, 'id' | 'title'>): string => {
  const slug = task.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, BRANCH_SLUG_LENGTH)
    .replace(/-$/, '');
  return `task/${task.id.toLowerCase()}${slug ? `-${slug}` : ''}`;
};

const WORKTREES_DIR = '.worktrees';
/** A worktree's `.git` file names the repository's gitdir it belongs to. */
const GIT_DIR_LINE = /^gitdir:(.*)$/m;
/** The name a foreign task copy is moved aside under. */
const FOREIGN_SUFFIX = '.foreign-';
const DEPENDENCIES_DIR = 'node_modules';
const ENV_FILE = '.env';
const TEST_DATABASE_SCRIPT = 'scripts/test-database.ts';
/** Larger ignored files (databases, logs, builds) are not configuration: not copied. */
const MAX_SHARED_FILE_BYTES = 1_048_576; // 1 MiB

/** TEST_DATABASE_URL of a task's copy points to its own database, e.g. hotel_test_b_01. */
export function ownTestDatabase(envFile: string, taskId: string): void {
  const suffix = `_${taskId.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const text = readFileSync(envFile, 'utf8');
  writeFileSync(
    envFile,
    text.replace(
      /^(TEST_DATABASE_URL=\S*?\/)([A-Za-z0-9_]+)(?=\?\S*$|$)/m,
      (_whole, head: string, name: string) =>
        `${head}${name.endsWith(suffix) ? name : `${name}${suffix}`}`
    )
  );
}

/** One round of a task's change as git gives it: the revisions and the unified diff. */
export interface RawRound {
  readonly base: string;
  readonly head: string;
  readonly merge: string | null;
  readonly runId: string | null;
  readonly patch: string;
}

export class GitWorktrees {
  readonly repoRoot: string;
  readonly worktreesRoot: string;
  readonly mainBranch: string;
  /** Merges into main happen one at a time. */
  private merging: Promise<unknown> = Promise.resolve();

  constructor(options: WorktreeOptions) {
    this.repoRoot = options.repoRoot;
    this.mainBranch = options.mainBranch ?? 'main';
    this.worktreesRoot =
      options.worktreesRoot ??
      join(dirname(options.repoRoot), '.worktrees', basename(options.repoRoot));
    // Shared dependencies are links; git must never commit them (.gitignore's `node_modules/` matches directories only).
    const exclude = join(
      this.runGit(this.repoRoot, 'rev-parse', '--git-common-dir')
        .trim()
        .replace(/^(?!\/)/, `${this.repoRoot}/`),
      'info',
      'exclude'
    );
    mkdirSync(dirname(exclude), { recursive: true });
    const current = existsSync(exclude) ? readFileSync(exclude, 'utf8') : '';
    if (!/^node_modules$/m.test(current))
      writeFileSync(exclude, `${current.replace(/\n?$/, '\n')}node_modules\n`);
  }

  private runGit(cwd: string, ...args: string[]): string {
    return execFileSync('git', [...IDENTITY, ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: GIT_OUTPUT_BYTES,
    });
  }

  private tryGit(cwd: string, ...args: string[]): { ok: boolean; out: string } {
    try {
      return { ok: true, out: this.runGit(cwd, ...args) };
    } catch (error) {
      const failure = error as { stdout?: string; stderr?: string; message: string };
      return {
        ok: false,
        out: `${failure.stdout ?? ''}${failure.stderr ?? ''}` || failure.message,
      };
    }
  }

  findWorktreePath(task: Pick<Task, 'id'>): string {
    return join(this.worktreesRoot, task.id);
  }

  /**
   * The task's worktree on its branch, created on its first run and reused by later ones. A new
   * branch starts from `from` (main by default; the Agent lab starts from a task's branch, the
   * skeleton or an accepted experiment) and follows main unless `followMain` is false.
   */
  prepare(
    task: Pick<Task, 'id' | 'title'>,
    start: string | BranchStart = this.mainBranch
  ): TaskWorkspace {
    const { from, followMain } = this.readStart(start);
    const root = this.findWorktreePath(task);
    const branch = buildBranchName(task);
    let note: string | null = null;
    mkdirSync(this.worktreesRoot, { recursive: true });
    const stale = this.setAsideForeign(root);
    if (!existsSync(join(root, '.git'))) {
      if (this.hasBranch(branch)) this.runGit(this.repoRoot, 'worktree', 'add', root, branch);
      else this.runGit(this.repoRoot, 'worktree', 'add', '-b', branch, root, from);
    }
    const leftover = this.keepLeftover(root, task);
    // Work merged by other tasks since the last run. A conflict stays in the files for the agent to
    // resolve; its earlier work is never thrown away (run-4: merge conflicts are resolved, not restarted).
    const update = followMain ? this.mergeMain(root) : { conflicts: [], error: null };
    if (update.conflicts.length) note = describeConflict(update.conflicts, this.mainBranch);
    else if (update.error) note = `main could not be merged into your branch: ${update.error}`;
    this.share(root, task.id);
    const notes = [stale, leftover, note].filter(Boolean).join('\n\n') || null;
    return { root, branch, base: this.readRevision(root), note: notes };
  }

  /**
   * What a run that did not finish left uncommitted (stopped, restarted, out of limit) is committed
   * as WIP, and the next run is told so in one line (run-4, case 14): it neither builds on unknown
   * changes nor has to guess which ones a person wanted undone.
   */
  /**
   * A task copy left by another repository (run-9: the previous run's worktrees stayed beside the
   * new workspace, and P-01 reopened run-8's copy whose git no longer existed) is moved aside, never
   * reused or deleted: the task starts on a fresh copy of this repository. Returns a note, or null.
   */
  private setAsideForeign(root: string): string | null {
    const marker = join(root, '.git');
    if (!existsSync(marker) || statSync(marker).isDirectory()) return null;
    const gitDir = GIT_DIR_LINE.exec(readFileSync(marker, 'utf8'))?.[1]?.trim() ?? '';
    // Compared as real paths: the same folder may be named through a link (macOS /private, a mount).
    const own = realpathSync(join(this.repoRoot, '.git'));
    if (existsSync(gitDir) && realpathSync(gitDir).startsWith(own)) return null;
    const aside = `${root}${FOREIGN_SUFFIX}${Date.now()}`;
    renameSync(root, aside);
    this.runGit(this.repoRoot, 'worktree', 'prune');
    return `A copy of this task from another repository was moved aside (${basename(aside)}); you start on a fresh copy of main.`;
  }

  private readStart(start: string | BranchStart): Required<BranchStart> {
    return typeof start === 'string'
      ? { from: start, followMain: true }
      : { from: start.from ?? this.mainBranch, followMain: start.followMain ?? true };
  }

  /**
   * Where the branch's own work starts: the revision recorded for it (an Agent lab branch that
   * starts from the skeleton or from another experiment), or where it left main.
   */
  readBranchBase(root: string): string | null {
    const branch = this.tryGit(root, 'rev-parse', '--abbrev-ref', 'HEAD');
    const own = branch.ok
      ? this.tryGit(root, 'config', '--get', `branch.${branch.out.trim()}.${BASE_CONFIG_KEY}`)
      : null;
    if (own?.ok && own.out.trim()) return own.out.trim();
    const base = this.tryGit(root, 'merge-base', this.mainBranch, 'HEAD');
    return base.ok ? base.out.trim() : null;
  }

  /** Records where the branch's own work starts (its current revision): its diffs begin there. */
  markBranchBase(root: string): string | null {
    const revision = this.readRevision(root);
    const branch = this.runGit(root, 'rev-parse', '--abbrev-ref', 'HEAD').trim();
    if (revision) this.runGit(root, 'config', `branch.${branch}.${BASE_CONFIG_KEY}`, revision);
    return revision;
  }

  /** The first commit of main: the stacks' skeleton, before any feature. */
  findRootCommit(): string {
    const roots = this.runGit(this.repoRoot, 'rev-list', '--max-parents=0', this.mainBranch);
    return roots.trim().split('\n')[0] || this.mainBranch;
  }

  /** Brings the paths main has into a worktree (approved artifacts on a skeleton) and commits them. */
  takeFromMain(root: string, paths: readonly string[], message: string): string | null {
    const present = paths.filter(
      path => this.tryGit(this.repoRoot, 'cat-file', '-e', `${this.mainBranch}:${path}`).ok
    );
    if (present.length) this.runGit(root, 'checkout', this.mainBranch, '--', ...present);
    return this.commit(root, message);
  }

  /**
   * Removes a task's worktree and its branch (an experiment of the Agent lab the person deleted).
   * A folder left without git (an interrupted `worktree add`) is removed too.
   */
  remove(task: Pick<Task, 'id' | 'title'>): void {
    const root = this.findWorktreePath(task);
    if (existsSync(join(root, '.git')))
      this.runGit(this.repoRoot, 'worktree', 'remove', '--force', root);
    if (existsSync(root)) rmSync(root, { recursive: true, force: true });
    this.runGit(this.repoRoot, 'worktree', 'prune');
    const branch = buildBranchName(task);
    if (this.hasBranch(branch)) this.runGit(this.repoRoot, 'branch', '-D', branch);
  }

  /** Whether a path of the worktree differs from its last commit (or is new). */
  hasChanges(root: string, path: string): boolean {
    const status = this.tryGit(root, 'status', '--porcelain', '--', path);
    return status.ok && status.out.trim() !== '';
  }

  /** Whether a local branch exists in the product repository. */
  hasBranch(branch: string): boolean {
    return this.tryGit(this.repoRoot, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`)
      .ok;
  }

  private keepLeftover(root: string, task: Pick<Task, 'id'>): string | null {
    const status = this.tryGit(root, 'status', '--porcelain');
    const files = status.ok ? status.out.split('\n').filter(Boolean) : [];
    if (!files.length) return null;
    const head = this.commit(root, `WIP ${task.id}: changes of a run that did not finish`);
    return `A run that did not finish left ${files.length} changed file(s); they are committed as WIP (${head?.slice(0, SHORT_REVISION) ?? 'HEAD'}, \`git show HEAD\`). Keep what is right; undo what the feedback or the product owner's comment asks to undo.`;
  }

  /**
   * Links ignored dependency folders and copies ignored local config files of the main tree into the worktree.
   * A layer that creates its own test database (scripts/test-database.ts) gets one per task: parallel tasks
   * and branches with different migrations never share a migration history.
   */
  private share(root: string, taskId: string): void {
    const listed = this.tryGit(
      this.repoRoot,
      'ls-files',
      '--others',
      '--ignored',
      '--exclude-standard',
      '--directory'
    );
    if (!listed.ok) return;
    const entries = listed.out
      .split('\n')
      .map(part => part.trim().replace(/\/$/, ''))
      .filter(entry => entry && !NOT_SHARED.test(entry) && !entry.startsWith(WORKTREES_DIR));
    for (const entry of entries)
      this.shareEntry({ source: join(this.repoRoot, entry), target: join(root, entry) }, taskId);
  }

  /** Dependencies are linked, small config files copied; a `.env` of a layer with its own test database gets the task's. */
  private shareEntry(
    paths: { readonly source: string; readonly target: string },
    taskId: string
  ): void {
    const { source, target } = paths;
    if (existsSync(target) || isLink(target)) return;
    try {
      const stats = statSync(source);
      mkdirSync(dirname(target), { recursive: true });
      if (stats.isDirectory() && basename(target) === DEPENDENCIES_DIR)
        symlinkSync(source, target, 'dir');
      if (stats.isDirectory() || stats.size >= MAX_SHARED_FILE_BYTES) return;
      copyFileSync(source, target);
      if (basename(target) === ENV_FILE && existsSync(join(dirname(target), TEST_DATABASE_SCRIPT)))
        ownTestDatabase(target, taskId);
    } catch {
      // a file that disappeared meanwhile is not needed
    }
  }

  readRevision(root: string): string | null {
    return new GitRepository(root).readRevision();
  }

  readChanges(root: string, base: string): RunChanges | null {
    return new GitRepository(root).readChanges(base);
  }

  /** Repository paths the task's branch changes relative to main (what a reviewer of the task reads). */
  /** What the branch changed against main, its uncommitted work included; null without a common base. */
  readBranchChanges(root: string): RunChanges | null {
    const base = this.readBranchBase(root);
    return base ? this.readChanges(root, base) : null;
  }

  /** One file's diff against main: a new file shows whole as added. */
  readFileDiff(root: string, path: string): string {
    const base = this.readBranchBase(root);
    const tracked = base ? this.tryGit(root, 'diff', base, '--', path) : null;
    if (tracked?.ok && tracked.out.trim()) return tracked.out;
    // `git diff --no-index` exits 1 when the files differ: its output is the diff.
    return this.tryGit(root, 'diff', '--no-index', '--', '/dev/null', path).out;
  }

  /** The whole change of a worktree's branch against where it left main, uncommitted work included. */
  readBranchDiff(root: string): string {
    const base = this.readBranchBase(root);
    return base ? this.tryGit(root, 'diff', base).out : '';
  }

  /**
   * A task's change in rounds (24.11): what each of its merges brought into main (`Merge <id>: …`,
   * against the merge's first parent), then its branch's work not merged yet, against where it
   * left main — as a merge request shows it. Oldest first.
   */
  readTaskRounds(taskId: string, branch: string | null): RawRound[] {
    const log = this.tryGit(
      this.repoRoot,
      'log',
      '--merges',
      '--first-parent',
      '--format=%H %P%x09%s',
      this.mainBranch
    );
    const prefix = `Merge ${taskId}: `;
    const merged = (log.ok ? log.out.split('\n') : [])
      .map(line => line.split('\t'))
      .filter(([, subject]) => subject?.startsWith(prefix))
      .map(([parents, subject]) => this.readMergeRound(parents ?? '', subject ?? ''))
      .reverse();
    const open = branch ? this.readOpenRound(branch) : null;
    return [...merged, ...(open ? [open] : [])];
  }

  private readMergeRound(parents: string, subject: string): RawRound {
    const [merge = '', base = ''] = parents.split(' ');
    return {
      base,
      head: merge,
      merge,
      runId: /\((R-[^)]+)\)$/.exec(subject)?.[1] ?? null,
      patch: this.tryGit(this.repoRoot, 'diff', base, merge).out,
    };
  }

  /** The branch's work main does not have yet; null when there is none (or no such branch). */
  private readOpenRound(branch: string): RawRound | null {
    const tip = this.tryGit(this.repoRoot, 'rev-parse', '--verify', `${branch}^{commit}`);
    if (!tip.ok) return null;
    const head = tip.out.trim();
    const base = this.tryGit(this.repoRoot, 'merge-base', this.mainBranch, head);
    if (!base.ok || base.out.trim() === head) return null;
    const patch = this.tryGit(this.repoRoot, 'diff', base.out.trim(), head).out;
    return patch.trim() ? { base: base.out.trim(), head, merge: null, runId: null, patch } : null;
  }

  listBranchFiles(root: string): string[] {
    const base = this.readBranchBase(root);
    const diff = base
      ? this.tryGit(root, 'diff', '--name-only', base, 'HEAD')
      : { ok: false, out: '' };
    const open = this.tryGit(root, 'diff', '--name-only', 'HEAD');
    return [
      ...new Set(
        [diff, open].flatMap(output =>
          output.ok
            ? output.out
                .split('\n')
                .map(part => part.trim())
                .filter(Boolean)
            : []
        )
      ),
    ];
  }

  /**
   * Merges main into the task's branch in its worktree. Files changed on one side only merge by
   * themselves; a conflicted file keeps its markers and the merge stays open until a commit ends it.
   */
  mergeMain(root: string): BranchUpdate {
    const merged = this.tryGit(root, 'merge', '--no-edit', this.mainBranch);
    if (merged.ok) return { conflicts: [], error: null };
    const conflicts = this.listConflicts(root);
    if (conflicts.length) return { conflicts, error: null };
    this.tryGit(root, 'merge', '--abort');
    return { conflicts: [], error: merged.out.slice(0, MESSAGE_LENGTH) };
  }

  /** Files git still marks as conflicted (unmerged). */
  listConflicts(root: string): string[] {
    return this.tryGit(root, 'diff', '--name-only', '--diff-filter=U')
      .out.split('\n')
      .filter(Boolean);
  }

  /** A file as main has it; null when main has no such file. */
  readMainFile(path: string): string | null {
    const shown = this.tryGit(this.repoRoot, 'show', `${this.mainBranch}:${path}`);
    return shown.ok ? shown.out : null;
  }

  /** Files of main under these folders (the approved design a design review may name). */
  listMainFiles(folders: readonly string[]): string[] {
    const listed = this.tryGit(this.repoRoot, 'ls-files', '--', ...folders);
    return listed.ok ? listed.out.split('\n').filter(Boolean) : [];
  }

  /**
   * Files that still contain a conflict marker line: the tracked ones, and `conflicted` read from the
   * disk itself — git grep may pass over a file still unmerged in the index (run-11, F-18: a second
   * file kept its markers after the agent resolved the first one with a script).
   */
  findConflictMarkers(root: string, conflicted: readonly string[] = []): string[] {
    const found = this.tryGit(root, 'grep', '-l', '-I', '-E', CONFLICT_MARKER);
    const tracked = found.ok ? found.out.split('\n').filter(Boolean) : [];
    const marker = new RegExp(CONFLICT_MARKER, 'm');
    const onDisk = conflicted.filter(file => {
      const path = join(root, file);
      return existsSync(path) && marker.test(readFileSync(path, 'utf8'));
    });
    return [...new Set([...tracked, ...onDisk])];
  }

  /** Ends an open merge without keeping it (a resolution that failed). */
  abortMerge(root: string): void {
    this.tryGit(root, 'merge', '--abort');
  }

  /** Commits whatever the run left in the worktree; returns the new head (unchanged when there was nothing). */
  commit(root: string, message: string): string | null {
    this.runGit(root, 'add', '-A');
    // An open merge (main into the branch) is concluded even when it brings no new content.
    const merging = this.tryGit(root, 'rev-parse', '-q', '--verify', 'MERGE_HEAD').ok;
    if (merging || !this.tryGit(root, 'diff', '--cached', '--quiet').ok)
      this.runGit(root, 'commit', '-q', '--no-verify', '-m', message);
    return this.readRevision(root);
  }

  /** Commits files the Factory itself produced on main (generated API types), between merges. */
  commitMain(paths: readonly string[], message: string): Promise<string | null> {
    const next = this.merging.then(() => {
      this.runGit(this.repoRoot, 'add', '--', ...paths);
      if (this.tryGit(this.repoRoot, 'diff', '--cached', '--quiet').ok) return null;
      this.runGit(this.repoRoot, 'commit', '-q', '--no-verify', '-m', message, '--', ...paths);
      return this.readRevision(this.repoRoot);
    });
    this.merging = next.catch(() => undefined);
    return next;
  }

  /** Merges the task's branch into main (one merge at a time); a conflict leaves main unchanged. */
  merge(branch: string, message: string): Promise<MergeOutcome> {
    const next = this.merging.then((): MergeOutcome => {
      const before = this.readRevision(this.repoRoot);
      const merged = this.tryGit(
        this.repoRoot,
        'merge',
        '--no-ff',
        '--no-edit',
        '-m',
        message,
        branch
      );
      if (!merged.ok) {
        const conflicts = this.tryGit(this.repoRoot, 'diff', '--name-only', '--diff-filter=U')
          .out.split('\n')
          .filter(Boolean);
        this.tryGit(this.repoRoot, 'merge', '--abort');
        return {
          ok: false,
          reason: conflicts.length
            ? `merge conflict with ${this.mainBranch} in ${conflicts.join(', ')}`
            : `merge into ${this.mainBranch} failed: ${merged.out.slice(0, MESSAGE_LENGTH)}`,
          ...(conflicts.length ? { conflicts } : {}),
        };
      }
      const head = this.readRevision(this.repoRoot) ?? '';
      const files = before
        ? this.tryGit(this.repoRoot, 'diff', '--name-only', before, head)
            .out.split('\n')
            .filter(Boolean)
        : [];
      return { ok: true, head, layers: [...new Set(files.map(file => file.split('/')[0]))], files };
    });
    this.merging = next.catch(() => undefined);
    return next;
  }
}

const isLink = (path: string): boolean => {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
};

/** What an agent reads when main conflicted with its branch: the files, and how to resolve them. */
/** What a merge sub-run fixes when the owner's checks fail on the merged branch (run-8, G01). */
export function describeMergedFailure(failure: string, mainBranch: string): string {
  return [
    `The Factory merged ${mainBranch} into your branch and committed it; on the merged branch your layer's checks fail:`,
    failure,
    `Fix only that. Most often ${mainBranch} now has what your branch wrote again — a helper, a request, a text or a type in a shared folder such as support/: use the one from ${mainBranch} and delete your copy.`,
    'Change nothing else: no redesign, no new tests, no reading of specifications. Do not run git or test suites; the Factory commits your fix and runs the checks again.',
  ].join('\n');
}

export function describeConflict(files: readonly string[], mainBranch: string): string {
  return [
    `The Factory merged ${mainBranch} into your branch and these files conflict: ${files.join(', ')}.`,
    'Each one holds both versions between conflict markers (<<<<<<<, =======, >>>>>>>). Edit them so',
    'that both changes keep working — yours and what other tasks merged — and remove every marker;',
    'change nothing else: no redesign, no new tests, no reading of specifications or product code.',
    "Do not run git: the Factory commits the merge when you finish and then runs your layer's checks",
    '(build, lint, format, unit tests) on the merged branch itself; a failure comes back to you. You',
    'may run the type check or the linter once to see the merge compiles; no test suites, nothing in',
    'the background. A failure the merge itself caused (a renamed import, a duplicate definition) you',
    'fix; anything else you report in your result without fixing it, so it goes through its review.',
  ].join(' ');
}
