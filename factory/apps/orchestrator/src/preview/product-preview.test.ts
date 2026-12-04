// The product preview without real dev servers: scripted processes, probes and
// migrations check the lifecycle a person sees in the console.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { ProductPreview, readTestSupportFlags, type PreviewOptions } from './product-preview.ts';
import {
  PreviewServiceState,
  PreviewServiceName,
  AgentRole,
} from '../../../../packages/contracts/src/index.ts';

class FakeChild extends EventEmitter {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  exitCode: number | null = null;
  readonly pid = undefined;
  kill(signal: NodeJS.Signals = 'SIGTERM'): boolean {
    this.exit(null, signal);
    return true;
  }
  exit(code: number | null, signal: NodeJS.Signals | null = null): void {
    this.exitCode = code ?? 1;
    this.emit('exit', code, signal);
  }
}

function repo(): string {
  const root = mkdtempSync(join(tmpdir(), 'preview-'));
  for (const layer of ['backend', 'frontend'])
    mkdirSync(join(root, layer, 'node_modules'), { recursive: true });
  return root;
}

function harness(root: string, overrides: Partial<PreviewOptions> = {}) {
  const children: Record<string, FakeChild> = {};
  const spawned: { args: readonly string[]; cwd: string; env: NodeJS.ProcessEnv }[] = [];
  const migrations: string[] = [];
  /** The product's installation steps, run after each migrate (run-4, case 16). */
  const setups: string[] = [];
  let up = true;
  const preview = new ProductPreview({
    workspaceRoot: root,
    readyTimeoutMs: 50,
    probeEveryMs: 5,
    spawnServer: ({ args, cwd, env }) => {
      const child = new FakeChild();
      children[cwd.endsWith('backend') ? 'backend' : 'frontend'] = child;
      spawned.push({ args, cwd, env });
      return child as unknown as ChildProcess;
    },
    runCommand: async ({ args, cwd }) => {
      const steps = args.includes('setup') ? setups : migrations;
      steps.push(`${cwd.split('/').at(-1)}: ${args.join(' ')}`);
      return { code: 0, output: 'migrated 001_rooms' };
    },
    probe: async () => up,
    ...overrides,
  });
  return { preview, children, spawned, migrations, setups, setUp: (flag: boolean) => (up = flag) };
}

const isRunning = (preview: ProductPreview): boolean =>
  preview.describeStatus().services.every(service => service.state === PreviewServiceState.Running);

const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise(resolve => setTimeout(resolve, 5));
};

test('start: the backend migrates and serves the API for the site; both become running', async () => {
  const root = repo();
  try {
    const preview = harness(root);
    await preview.preview.start();
    await until(() => isRunning(preview.preview));
    const status = preview.preview.describeStatus();
    assert.equal(status.available, true);
    assert.deepEqual(
      status.services.map(service => [service.name, service.state, service.url]),
      [
        ['frontend', 'running', 'http://localhost:4201'],
        ['backend', 'running', 'http://127.0.0.1:3000'],
      ]
    );
    assert.deepEqual(
      preview.migrations,
      ['backend: run migrate'],
      'migrations before the backend starts'
    );
    assert.deepEqual(
      preview.setups,
      ['backend: run setup --if-present'],
      'then the installation steps of the product: the first admin exists before QA signs in'
    );
    const backend = preview.spawned.find(child => child.cwd.endsWith('backend'))!;
    assert.equal(backend.env['CORS_ORIGIN'], 'http://localhost:4201', 'the site may call the API');
    assert.equal(
      backend.env['FILES_BASE_URL'],
      'http://localhost:3000/media',
      'photos are addressed absolutely, so the site loads them from the API'
    );
    assert.equal(
      backend.env['ENABLE_TEST_SUPPORT'],
      '1',
      'QA seeds data through test-support routes'
    );
    assert.deepEqual(preview.spawned.find(child => child.cwd.endsWith('frontend'))!.args, [
      'start',
      '--',
      '--port',
      '4201',
      '--host',
      '127.0.0.1',
    ]);
    assert.deepEqual(
      preview.preview.urls,
      { apiUrl: 'http://127.0.0.1:3000', baseUrl: 'http://localhost:4201' },
      'QA reaches the API over IPv4, where it listens: Node resolves localhost to ::1 (run-8, G04)'
    );

    preview.children['frontend']!.stdout.write(
      '\u001b[32mApplication bundle generation complete.\u001b[0m\n'
    );
    await until(() => preview.preview.describeService(PreviewServiceName.Frontend).log.length > 1);
    assert.equal(
      preview.preview.describeService(PreviewServiceName.Frontend).log.at(-1),
      'Application bundle generation complete.',
      'colours stripped'
    );

    await preview.preview.start(); // already running: nothing new
    assert.equal(preview.spawned.length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a crash is shown as failed with its reason; the next finished task of that layer starts it again', async () => {
  const root = repo();
  try {
    const preview = harness(root);
    await preview.preview.start([PreviewServiceName.Backend]);
    await until(
      () =>
        preview.preview.describeService(PreviewServiceName.Backend).state ===
        PreviewServiceState.Running
    );
    preview.children['backend']!.stderr.write('SyntaxError: Unexpected token\n');
    preview.children['backend']!.exit(1);
    await until(
      () =>
        preview.preview.describeService(PreviewServiceName.Backend).state ===
        PreviewServiceState.Failed
    );
    assert.match(
      preview.preview.describeService(PreviewServiceName.Backend).detail ?? '',
      /exited \(code 1\)/
    );
    assert.ok(
      preview.preview
        .describeService(PreviewServiceName.Backend)
        .log.includes('SyntaxError: Unexpected token')
    );

    await preview.preview.followTaskDone({ role: AgentRole.FrontendAgent });
    assert.equal(preview.spawned.length, 1, 'a frontend task does not touch the backend');
    await preview.preview.followTaskDone({ role: AgentRole.BackendAgent });
    await until(
      () =>
        preview.preview.describeService(PreviewServiceName.Backend).state ===
        PreviewServiceState.Running
    );
    assert.equal(preview.spawned.length, 2, 'restarted');

    await preview.preview.followTaskDone({ role: AgentRole.BackendAgent });
    assert.equal(
      preview.migrations.length,
      3,
      'a running backend only migrates after a backend task'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('stop ends the dev servers; a server that never answers, or a layer without dependencies, fails', async () => {
  const root = repo();
  try {
    const preview = harness(root);
    await preview.preview.start([PreviewServiceName.Frontend]);
    await until(
      () =>
        preview.preview.describeService(PreviewServiceName.Frontend).state ===
        PreviewServiceState.Running
    );
    await preview.preview.stop();
    assert.deepEqual(
      preview.preview.describeStatus().services.map(service => service.state),
      ['stopped', 'stopped']
    );

    preview.setUp(false);
    await preview.preview.start([PreviewServiceName.Frontend]);
    await until(
      () =>
        preview.preview.describeService(PreviewServiceName.Frontend).state ===
        PreviewServiceState.Failed
    );
    assert.match(
      preview.preview.describeService(PreviewServiceName.Frontend).detail ?? '',
      /did not answer on http:\/\/localhost:4201/
    );

    rmSync(join(root, 'backend', 'node_modules'), { recursive: true });
    await preview.preview.start([PreviewServiceName.Backend]);
    assert.equal(preview.preview.describeService(PreviewServiceName.Backend).state, 'failed');
    assert.match(
      preview.preview.describeService(PreviewServiceName.Backend).detail ?? '',
      /run npm install in backend/
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a merge into main migrates the running backend and restarts a crashed server; QA waits until both answer', async () => {
  const root = repo();
  try {
    const preview = harness(root);
    assert.equal(await preview.preview.ensureRunning(1000), true, 'starts both and waits');
    assert.equal(preview.spawned.length, 2);
    await preview.preview.followMerge(['backend', 'docs']);
    assert.equal(preview.migrations.length, 2, 'migrated again after the merge');
    preview.children['frontend']!.exit(1);
    await until(
      () =>
        preview.preview.describeService(PreviewServiceName.Frontend).state ===
        PreviewServiceState.Failed
    );
    await preview.preview.followMerge(['frontend']);
    await until(
      () =>
        preview.preview.describeService(PreviewServiceName.Frontend).state ===
        PreviewServiceState.Running
    );
    assert.equal(preview.spawned.length, 3, 'the crashed site restarted');
    await preview.preview.followMerge(['qa']);
    assert.equal(preview.migrations.length, 2, 'a change elsewhere touches neither');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the preview keeps its environment: a leftover server is stopped and logged; a port held by another program fails the service with the reason (run-3, case 11)', async () => {
  const root = repo();
  const freed: number[] = [];
  const environment = {
    repairDatabase: async () => ({ fixed: ['created the database "hotel"'], problems: [] }),
    freePort: async (port: number) => {
      freed.push(port);
      return port === 4201
        ? {
            fixed: [],
            problems: [
              'port 4201 is held by node vite (pid 99, /Users/kate/other-app), not by the Factory: stop it, then start the service again',
            ],
          }
        : {
            fixed: [`stopped a leftover Factory dev server on port ${port} (pid 4242)`],
            problems: [],
          };
    },
  };
  const { preview, migrations } = harness(root, { environment });
  await preview.start();
  await until(
    () => preview.describeService(PreviewServiceName.Backend).state === PreviewServiceState.Running
  );
  assert.deepEqual(freed.sort(), [3000, 4201]);
  const backend = preview.describeService(PreviewServiceName.Backend);
  assert.ok(
    backend.log.includes(
      'fixed by the Factory: stopped a leftover Factory dev server on port 3000 (pid 4242)'
    )
  );
  assert.ok(backend.log.includes('fixed by the Factory: created the database "hotel"'));
  assert.equal(migrations.length, 1, 'migrations ran after the database was there');
  const frontend = preview.describeService(PreviewServiceName.Frontend);
  assert.equal(frontend.state, 'failed');
  assert.match(frontend.detail ?? '', /port 4201 is held by node vite/);
  assert.match(preview.describeProblem() ?? '', /^frontend: port 4201 is held by node vite/);
  rmSync(root, { recursive: true });
});

test('migrations are not run when the database needs a person; the log says why', async () => {
  const root = repo();
  const environment = {
    repairDatabase: async () => ({
      fixed: [],
      problems: [
        'Docker is not running: start Docker Desktop; the Factory starts the product database itself then',
      ],
    }),
    freePort: async () => ({ fixed: [], problems: [] }),
  };
  const { preview, migrations } = harness(root, { environment });
  await preview.start([PreviewServiceName.Backend]);
  assert.equal(migrations.length, 0);
  assert.ok(
    preview
      .describeService(PreviewServiceName.Backend)
      .log.some(text => text.startsWith('migrations not run: Docker is not running'))
  );
  rmSync(root, { recursive: true });
});

test('test support is turned on with the value the product itself writes (run-6, B-02)', () => {
  const root = mkdtempSync(join(tmpdir(), 'preview-flags-'));
  try {
    writeFileSync(
      join(root, '.env.example'),
      'PORT=3000\nTEST_SUPPORT=true\nENABLE_TEST_SUPPORT=0\n'
    );
    assert.deepEqual(readTestSupportFlags(root), { TEST_SUPPORT: 'true' });
    assert.deepEqual(readTestSupportFlags(join(root, 'missing')), {});
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a merge of static files waits until the running site serves them, and restarts a site that does not (run-8)', async () => {
  const root = repo();
  try {
    mkdirSync(join(root, 'frontend', 'public', 'mockups'), { recursive: true });
    mkdirSync(join(root, 'frontend', 'src'), { recursive: true });
    writeFileSync(join(root, 'frontend', 'src', 'main.ts'), '');
    writeFileSync(join(root, 'frontend', 'public', 'mockups', 'login.html'), 'mockup');
    let serves = false;
    const touched: string[] = [];
    const preview = harness(root, {
      staticFiles: {
        everyMs: 0,
        timeoutMs: 0,
        touch: file => touched.push(file),
        readBody: async () => Buffer.from(serves ? 'mockup' : 'the app'),
      },
    });
    assert.equal(await preview.preview.ensureRunning(1000), true);
    const merged = ['frontend/public/mockups/login.html', 'docs/design/screens/login.md'];

    serves = true;
    await preview.preview.followMerge(['frontend', 'docs'], merged);
    assert.equal(touched.length, 1, 'the site builds again');
    assert.equal(preview.spawned.length, 2, 'and serves the mockup without a restart');

    serves = false;
    await preview.preview.followMerge(['frontend', 'docs'], merged);
    assert.equal(preview.spawned.length, 3, 'a site that does not serve it restarts');

    await preview.preview.followMerge(['docs'], ['docs/design/screens/login.md']);
    assert.equal(touched.length, 2, 'a merge without static files touches nothing');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
