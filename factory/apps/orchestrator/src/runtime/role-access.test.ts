import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import type { Options } from '@anthropic-ai/claude-agent-sdk';
import { AgentRole, ArtifactType } from '../../../../packages/contracts/src/index.ts';
import { ContextBuilder } from '../context/context-builder.ts';
import { FACTORY_ROOT } from '../factory.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import { buildRoleAccess } from './claude/role-access.ts';
import { SessionHooks } from './claude/session-hooks.ts';
import { createToolPolicy } from './shell-policy.ts';
import { AgentStatus, type AgentRunRequest } from './provider.ts';

const stacks = {
  [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind',
  [AgentRole.BackendAgent]: 'fastify-postgres',
  [AgentRole.QaAgent]: 'qa-playwright',
};
const layers = {
  [AgentRole.FrontendAgent]: 'frontend',
  [AgentRole.BackendAgent]: 'backend',
  [AgentRole.QaAgent]: 'qa',
};
const builder = new ContextBuilder({
  factoryRoot: FACTORY_ROOT,
  stacks,
  domain: 'booking',
  project: 'hotel-booking',
});
function fixture(role = AgentRole.FrontendAgent, kind?: string) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'role-scope-')));
  for (const path of [
    'frontend/src',
    'backend/src',
    'qa/api',
    'qa/e2e',
    'contracts',
    'docs/product',
  ])
    mkdirSync(join(root, path), { recursive: true });
  writeFileSync(join(root, 'contracts/openapi.yaml'), 'openapi: 3.1.0');
  writeFileSync(join(root, 'frontend/eslint.config.js'), 'protected');
  const task = {
    ...HOTEL_TASKS.find(candidate => candidate.role === role)!,
    ...(kind ? { kind } : {}),
  };
  const context = builder.build(task, [], {
    artifacts: [
      {
        id: 'api-contract@1',
        type: ArtifactType.ApiContract,
        path: 'contracts/openapi.yaml',
        version: 1,
        taskId: 'A-01',
        runId: 'R-A-01',
        createdAt: '',
      },
    ],
  });
  const request: AgentRunRequest = {
    role,
    task,
    runId: 'audit',
    attempt: 1,
    context,
    feedback: null,
    related: [],
  };
  const access = buildRoleAccess({
    request,
    root,
    factoryRoot: FACTORY_ROOT,
    domain: 'booking',
    layerRoots: layers,
    writeRoots: [layers[role as keyof typeof layers]],
  });
  const policy = createToolPolicy({
    role,
    root,
    cwd: access.cwd,
    readRoots: access.readRoots,
    writeRoots: access.writeRoots,
    protectedPaths: access.protectedPaths,
    executables: access.executables,
    qaProjects: access.qaProjects,
    tools: new Set(['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash']),
  });
  return { root, request, access, policy };
}

test('every role reads the whole product and writes only its layer; contracts are read-only and symlinks do not widen writes', () => {
  const { root, policy } = fixture();
  try {
    assert.equal(policy('Read', { file_path: 'src/app.ts' }), null);
    assert.equal(policy('Write', { file_path: 'frontend/src/new.ts' }), null);
    // Reads span the product (run-4, 18:45): QA cites the executor's tests, every role reads the backlog.
    assert.equal(policy('Read', { file_path: 'backend/src/app.ts' }), null);
    assert.match(policy('Write', { file_path: 'backend/src/app.ts' }) ?? '', /may change only/);
    assert.equal(policy('Read', { file_path: '../contracts/openapi.yaml' }), null);
    assert.match(
      policy('Write', { file_path: '../contracts/openapi.yaml' }) ?? '',
      /may change only/
    );
    assert.match(policy('Write', { file_path: 'eslint.config.js' }) ?? '', /protected/);
    assert.match(
      policy('Edit', { file_path: 'src/app/shared/api/generated/api-models.ts' }) ?? '',
      /protected/
    );
    assert.equal(policy('Glob', { pattern: '**/*.ts' }), null);
    assert.equal(policy('Glob', { pattern: '../backend/**/*.ts' }), null);
    assert.equal(policy('Grep', { pattern: 'secret', path: root }), null);
    symlinkSync(join(root, 'backend'), join(root, 'frontend/foreign'));
    assert.match(policy('Write', { file_path: 'foreign/src/app.ts' }) ?? '', /may change only/);
    symlinkSync(join(root, 'frontend/eslint.config.js'), join(root, 'frontend/alias.js'));
    assert.match(policy('Write', { file_path: 'alias.js' }) ?? '', /protected/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/** No sandboxed command reads the machine's keys and tokens (S-3). */
function assertSecretsHidden(sandbox: NonNullable<Options['sandbox']>): void {
  const denied = sandbox.filesystem?.denyRead ?? [];
  assert.ok(denied.includes(join(homedir(), '.ssh')), '~/.ssh');
  assert.ok(denied.includes(join(homedir(), 'Library/Keychains')), 'the keychain');
}

test('Bash has compulsory SDK isolation and rejects obvious cross-layer operations before execution', () => {
  const { root, access, policy } = fixture();
  try {
    const sandbox: NonNullable<Options['sandbox']> = access.sandbox;
    assert.equal(sandbox.enabled, true);
    assert.equal(sandbox.failIfUnavailable, true);
    assert.equal(sandbox.allowUnsandboxedCommands, false);
    assert.equal(access.cwd, join(root, 'frontend'));
    assert.ok(
      !sandbox.filesystem?.denyRead?.includes(join(root, 'backend')),
      'the product is readable'
    );
    assertSecretsHidden(sandbox);
    assert.ok(sandbox.filesystem?.denyWrite?.includes(join(root, 'frontend/eslint.config.js')));
    assert.ok(!access.executables.some(path => /fastapi|pytest|fastify/.test(path)));
    assert.equal(policy('Bash', { command: 'cat ../backend/src/app.ts' }), null);
    assert.match(
      policy('Bash', { command: 'printf x > ../backend/src/app.ts' }) ?? '',
      /may change only/
    );
    assert.match(policy('Bash', { command: 'printf x > eslint.config.js' }) ?? '', /protected/);
    assert.equal(policy('Bash', { command: 'git show HEAD:backend/src/app.ts -- .' }), null);
    assert.equal(policy('Bash', { command: 'cat < ../contracts/openapi.yaml' }), null);
    assert.equal(policy('Bash', { command: 'git diff main -- .' }), null);
    assert.equal(policy('Bash', { command: 'npm test' }), null);
    assert.match(
      policy('Bash', { command: 'tail -n +1 -f /tmp/e2e-run.log | grep -m1 passed' }) ?? '',
      /nothing that waits forever/,
      'run-6: a tail -f kept a merge session open'
    );
    assert.match(policy('Bash', { command: 'tail --follow=name out.log' }) ?? '', /waits forever/);
    assert.equal(policy('Bash', { command: 'tail -n 50 out.log' }), null, 'a plain tail reads');
    assert.match(
      policy('Bash', { command: 'npx playwright test', run_in_background: true }) ?? '',
      /no background commands/
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('tests run once after writing and once per fix: no repeats (owner, 01.12)', () => {
  const { root, policy } = fixture();
  try {
    assert.match(
      policy('Bash', {
        command: 'for i in 1 2 3; do npx playwright test --project=api api/b-13.spec.ts; done',
      }) ?? '',
      /no repeats/,
      'owner, 01.12: QA B-13 ran its suite in loops'
    );
    assert.match(
      policy('Bash', { command: 'npx playwright test e2e/f-08.spec.ts --repeat-each=5' }) ?? '',
      /no repeats/
    );
    assert.equal(
      policy('Bash', { command: 'for f in src/*.ts; do wc -l "$f"; done' }),
      null,
      'a loop that runs no tests is fine'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('repository-relative paths are normalized before the actual SDK tool, not just in the policy', async () => {
  const { root, access, policy } = fixture();
  try {
    const hooks = new SessionHooks({
      root,
      cwd: access.cwd,
      policy,
      writes: true,
      lintOnSave: false,
    });
    const result = await hooks.checkPermission('Write', {
      file_path: 'frontend/src/new.ts',
      content: 'x',
    });
    assert.equal(result.behavior, 'allow');
    if (result.behavior === 'allow')
      assert.equal(result.updatedInput.file_path, join(root, 'frontend/src/new.ts'));
    const read = await hooks.checkBeforeTool({
      tool_name: 'Read',
      tool_input: { file_path: 'contracts/openapi.yaml' },
    });
    assert.equal(
      (read.hookSpecificOutput as { updatedInput: { file_path: string } }).updatedInput.file_path,
      join(root, 'contracts/openapi.yaml')
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('QA project selection prevents unnecessary browser launches while retaining the applicable full regression suite', () => {
  const { root, policy } = fixture(AgentRole.QaAgent, 'API acceptance suite');
  try {
    assert.equal(policy('Bash', { command: 'npx playwright test --project=api' }), null);
    assert.equal(policy('Bash', { command: 'npm run test:api' }), null);
    for (const command of [
      'npx playwright test --project=e2e',
      'npx playwright test',
      'npm test',
      'npm run test:e2e',
    ])
      assert.match(policy('Bash', { command }) ?? '', /only the api project/, command);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a reviewer works from the reviewed layer, reads the product and writes nothing', () => {
  const { root, request } = fixture();
  try {
    const access = buildRoleAccess({
      request: {
        ...request,
        role: AgentRole.FrontendReviewer,
        reviewOf: {
          task: request.task,
          result: {
            taskId: request.task.id,
            runId: 'prior',
            status: AgentStatus.Completed,
            summary: '',
            changedFiles: [],
            acTrace: [],
            selfCheck: [],
          },
        },
      },
      root,
      factoryRoot: FACTORY_ROOT,
      domain: 'booking',
      layerRoots: layers,
      writeRoots: [],
    });
    assert.equal(access.cwd, join(root, 'frontend'));
    assert.deepEqual(access.writeRoots, []);
    assert.ok(access.sandbox.filesystem.denyWrite.includes(root));
    assert.ok(access.readRoots.includes(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('QA roles work without the OS sandbox so Chromium can launch on macOS; the others keep it (run-5, case 2)', () => {
  const qa = fixture(AgentRole.QaAgent);
  const frontend = fixture(AgentRole.FrontendAgent);
  try {
    assert.deepEqual(qa.access.sandbox.network.allowMachLookup, ['org.chromium.Chromium.*']);
    assert.equal(frontend.access.sandbox.network.allowMachLookup, undefined);
    // Chromium registers a Mach service too, which Seatbelt never allows: QA works without it.
    assert.equal(qa.access.sandbox.enabled, false);
    assert.equal(frontend.access.sandbox.enabled, true, 'every other role keeps the OS sandbox');
  } finally {
    rmSync(qa.root, { recursive: true, force: true });
    rmSync(frontend.root, { recursive: true, force: true });
  }
});

/** Relative imports that load at run time (`import type` is stripped), followed through every file. */
const VALUE_IMPORT = /(?:import|export)\s+(?!type\s)[^;]*?from\s+['"](\.[^'"]+)['"]/gs;

function listLoadedFiles(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  for (const [, spec] of readFileSync(entry, 'utf8').matchAll(VALUE_IMPORT)) {
    const file = resolve(dirname(entry), spec ?? '');
    if (existsSync(file)) listLoadedFiles(file, seen);
  }
  return seen;
}

/** The package.json Node reads for a file's module type: the nearest one above it. */
function findPackageJson(file: string): string | null {
  for (let folder = dirname(file); folder !== dirname(folder); folder = dirname(folder)) {
    const candidate = join(folder, 'package.json');
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

test('the OS sandbox lets an executor run its own check: every file check-task.ts loads is readable (run-8: 60 of 60 failed)', () => {
  for (const role of [AgentRole.FrontendAgent, AgentRole.BackendAgent]) {
    const { root, access } = fixture(role);
    try {
      const readable = access.sandbox.filesystem?.allowRead ?? [];
      const loaded = [...listLoadedFiles(join(FACTORY_ROOT, 'tools/check-task.ts'))];
      const needed = new Set([
        ...loaded,
        ...loaded.map(findPackageJson).filter(path => path !== null),
        join(FACTORY_ROOT, 'factory/core/agents', role, 'io-contract.json'),
        join(FACTORY_ROOT, 'factory/core/agents', role, 'validation.yaml'),
      ]);
      const hidden = [...needed]
        .map(path => realpathSync(path))
        .filter(
          path =>
            !readable.some(allowed => path === allowed || !relative(allowed, path).startsWith('..'))
        );
      assert.deepEqual(hidden, [], `${role} cannot read what its self-check loads`);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test("the designer reads the installed library of the frontend stack, through a worktree's link too", () => {
  const { root } = fixture();
  const installed = realpathSync(mkdtempSync(join(tmpdir(), 'installed-')));
  try {
    symlinkSync(installed, join(root, 'frontend/node_modules'));
    const task = { ...HOTEL_TASKS[0]!, role: AgentRole.Designer, kind: 'Design system' };
    const request: AgentRunRequest = {
      role: AgentRole.Designer,
      task,
      runId: 'audit',
      attempt: 1,
      context: builder.build(task, [], { artifacts: [] }),
      feedback: null,
      related: [],
    };
    const access = buildRoleAccess({
      request,
      root,
      factoryRoot: FACTORY_ROOT,
      domain: 'booking',
      layerRoots: layers,
      writeRoots: ['frontend/public/mockups'],
    });
    assert.ok(access.readRoots.includes(installed));
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(installed, { recursive: true, force: true });
  }
});
