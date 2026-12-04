// Where an Agent lab experiment's code starts, on a real git repository (owner's decision, 21.11).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  AgentRole,
  LabBase,
  TaskState,
  type LabExperiment,
} from '../../../../packages/contracts/src/index.ts';
import { GitWorktrees } from '../runtime/worktrees.ts';
import { LabWorkspaces } from './lab-workspaces.ts';

const PROJECT = 'hotel';
const PHOTO = 'auth-background.webp';

/** A product repository (skeleton, then a feature and the approved docs on main) and a factory with a brand photo. */
function createSetup(): { dir: string; workspaces: LabWorkspaces; worktrees: GitWorktrees } {
  const dir = mkdtempSync(join(tmpdir(), 'lab-ws-'));
  const repo = join(dir, 'product');
  mkdirSync(join(repo, 'frontend', 'src'), { recursive: true });
  writeFileSync(join(repo, 'frontend', 'src', 'main.ts'), 'export {};\n');
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
      cwd: repo,
      stdio: 'ignore',
    });
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-q', '-m', 'skeleton');
  mkdirSync(join(repo, 'docs', 'product'), { recursive: true });
  writeFileSync(join(repo, 'docs', 'product', 'specification.md'), '# Spec\n');
  mkdirSync(join(repo, 'contracts'));
  writeFileSync(join(repo, 'contracts', 'openapi.yaml'), 'openapi: 3.1.0\n');
  writeFileSync(join(repo, 'frontend', 'src', 'sign-in.ts'), 'export const old = 1;\n');
  git('add', '.');
  git('commit', '-q', '-m', 'the run');
  const assets = join(dir, 'factory', 'projects', PROJECT, 'assets');
  mkdirSync(assets, { recursive: true });
  writeFileSync(join(assets, PHOTO), 'photo');
  const samples = join(dir, 'factory', 'projects', PROJECT, 'samples', 'cards');
  mkdirSync(samples, { recursive: true });
  writeFileSync(join(samples, 'card-1.webp'), 'card');
  writeFileSync(join(samples, '..', 'README.md'), '# Samples\n');
  const worktrees = new GitWorktrees({ repoRoot: repo });
  return {
    dir,
    worktrees,
    workspaces: new LabWorkspaces({ worktrees, factoryRoot: dir, projectId: PROJECT }),
  };
}

const buildExperiment = (id: string, base: LabExperiment['base']): LabExperiment => ({
  id,
  sourceTaskId: null,
  task: {
    id,
    projectId: PROJECT,
    title: 'Sign-in page',
    role: AgentRole.FrontendAgent,
    kind: 'Form',
    state: TaskState.Created,
    dependsOn: [],
    acceptanceCriteria: [{ id: 'AC-1', text: 'signs in' }],
    domainRules: [],
    gate: null,
    attempt: 0,
    blockedReason: null,
    updatedAt: '',
  },
  ...(base ? { base } : {}),
  branch: null,
  createdAt: '',
  steps: [],
});

test('the skeleton base has the approved artifacts, the brand photo and the sample content, not the run code', () => {
  const { dir, workspaces, worktrees } = createSetup();
  try {
    const workspace = workspaces.prepare(buildExperiment('LAB-01', { kind: LabBase.Skeleton }), {
      baseBranch: () => null,
    });
    assert.ok(existsSync(join(workspace.root, 'docs', 'product', 'specification.md')));
    assert.ok(existsSync(join(workspace.root, 'contracts', 'openapi.yaml')));
    assert.ok(existsSync(join(workspace.root, 'frontend', 'public', 'brand', PHOTO)));
    const samples = join(workspace.root, 'frontend', 'public', 'samples');
    assert.ok(existsSync(join(samples, 'cards', 'card-1.webp')), 'sample photos for the mocks');
    assert.equal(existsSync(join(samples, 'README.md')), false);
    assert.equal(existsSync(join(workspace.root, 'frontend', 'src', 'sign-in.ts')), false);
    assert.deepEqual(worktrees.listBranchFiles(workspace.root), [], 'the base is not a change');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an experiment base starts from that experiment and an unknown one is refused', () => {
  const { dir, workspaces } = createSetup();
  try {
    const first = workspaces.prepare(buildExperiment('LAB-01', { kind: LabBase.Skeleton }), {
      baseBranch: () => null,
    });
    writeFileSync(join(first.root, 'frontend', 'src', 'page.ts'), 'export const page = 1;\n');
    const branches: Record<string, string> = { 'LAB-01': first.branch };
    const next = workspaces.prepare(
      buildExperiment('LAB-02', { kind: LabBase.Experiment, experimentId: 'LAB-01' }),
      { baseBranch: id => branches[id] ?? null }
    );
    assert.ok(existsSync(join(next.root, 'docs', 'product', 'specification.md')));
    assert.throws(
      () =>
        workspaces.prepare(
          buildExperiment('LAB-03', { kind: LabBase.Experiment, experimentId: 'LAB-09' }),
          { baseBranch: () => null }
        ),
      /LAB-09 has no branch/
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
