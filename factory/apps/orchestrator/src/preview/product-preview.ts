// The product under construction, running: the backend and the frontend of the
// product repository as dev servers with hot reload, so a person watches the site
// change while the agents work, and the QA gates test a running product
// (API_URL, BASE_URL). Not part of the orchestration model: it never changes a
// task; it only follows tasks that finished (thesis 3.8: observing the result).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AgentRole,
  PREVIEW_SERVICE_NAMES,
  PreviewServiceName,
  PreviewServiceState,
  type PreviewStatus,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import type { EnvironmentReport, ProductEnvironment } from '../runtime/environment.ts';
import type { RepositoryAdapter } from '../runtime/repository.ts';
import {
  pause,
  probeHttp,
  runCommand,
  spawnServer,
  type CommandRunner,
  type HttpProbe,
  type ServerSpawner,
} from './preview/preview-processes.ts';
import { PreviewServer, type ServiceDefinition } from './preview/preview-server.ts';
import { StaticFiles, type StaticFilesTools } from './static-files.ts';

export type {
  CommandRunner,
  HttpProbe,
  PreviewCommand,
  ServerSpawner,
} from './preview/preview-processes.ts';

export interface PreviewOptions {
  /** The product repository (workspace/hotel-booking-app). */
  readonly workspaceRoot: string;
  readonly backendPort?: number;
  readonly frontendPort?: number;
  /** How long a dev server may take to answer the first time (the first ng build is slow). */
  readonly readyTimeoutMs?: number;
  readonly probeEveryMs?: number;
  readonly repository?: RepositoryAdapter;
  /** Replaced in tests: starts a long-running dev server. */
  readonly spawnServer?: ServerSpawner;
  /** Replaced in tests: runs a short command (migrations) to completion. */
  readonly runCommand?: CommandRunner;
  /** Replaced in tests: does something answer HTTP at this URL? */
  readonly probe?: HttpProbe;
  /** Replaced in tests: how the preview sees the frontend's static files served. */
  readonly staticFiles?: StaticFilesTools;
  /** Keeps the database and the ports by itself (run-3, cases 11–13); without it the preview only reports. */
  readonly environment?: Pick<ProductEnvironment, 'repairDatabase' | 'freePort'>;
}

const PREVIEW_DEFAULTS = {
  backendPort: 3000,
  frontendPort: 4201,
  readyTimeoutMs: 180_000,
  probeEveryMs: 1000,
} as const;
const LOCAL_HOST = '127.0.0.1';
const DEPENDENCIES = 'node_modules';
const BOTH = [PreviewServiceName.Backend, PreviewServiceName.Frontend];
/** The service each executor's finished task changes. */
const SERVICE_OF_ROLE: Readonly<Partial<Record<AgentRole, PreviewServiceName>>> = {
  [AgentRole.BackendAgent]: PreviewServiceName.Backend,
  [AgentRole.FrontendAgent]: PreviewServiceName.Frontend,
};
const MIGRATE = { command: 'npm', args: ['run', 'migrate'] } as const;
/**
 * What an installation needs besides the schema (a first account, reference data): the product's
 * `setup` script, run after every migrate and safe to run again (run-4, case 16: nobody created
 * the first admin, so QA could not sign in). A product without the script skips the step.
 */
const SET_UP = { command: 'npm', args: ['run', 'setup', '--if-present'] } as const;
const SHORT_REVISION = 7;
/** The frontend's configuration that answers the API from contract mocks (FE-DATA-07). */
const MOCK_CONFIGURATION = ['--configuration', 'mock'];

/** The frontend's Angular workspace file, where the `mock` configuration is declared. */
const ANGULAR_WORKSPACE = 'angular.json';
const MOCK_CONFIGURATION_NAME = /"mock"\s*:/;

/** Whether the frontend declares the `mock` configuration its test mode serves (FE-DATA-07). */
export function hasMockConfiguration(frontendRoot: string): boolean {
  const file = join(frontendRoot, ANGULAR_WORKSPACE);
  return existsSync(file) && MOCK_CONFIGURATION_NAME.test(readFileSync(file, 'utf8'));
}

/** An Agent lab experiment the preview serves: its worktree, name, and whether on mocks. */
export interface ServedExperiment {
  readonly root: string;
  readonly name: string;
  readonly mocks?: boolean;
}

const isDown = (state: PreviewServiceState): boolean =>
  state === PreviewServiceState.Stopped || state === PreviewServiceState.Failed;

/** The test-support switches the preview turns on, by the skeleton's value (`=== '1'`). */
const TEST_SUPPORT_DEFAULTS: Readonly<Record<string, string>> = {
  ENABLE_TEST_SUPPORT: '1',
  TEST_SUPPORT: '1',
};

const OFF_VALUES: ReadonlySet<string> = new Set(['0', 'false', 'no', 'off']);

/**
 * The value that turns test support on, as the product's own `.env.example` writes it: a product
 * whose code checks `=== 'true'` gets `true`, not the skeleton's `1` (run-6, B-02: QA got 404).
 */
export function readTestSupportFlags(cwd: string): NodeJS.ProcessEnv {
  const example = join(cwd, '.env.example');
  if (!existsSync(example)) return {};
  const flags: NodeJS.ProcessEnv = {};
  for (const line of readFileSync(example, 'utf8').split(/\r?\n/)) {
    const [name = '', ...rest] = line.split('=');
    const value = rest.join('=').trim();
    // An example that leaves it off (`false`, `0`) says nothing of the value that turns it on.
    if (name.trim() in TEST_SUPPORT_DEFAULTS && value && !OFF_VALUES.has(value.toLowerCase()))
      flags[name.trim()] = value;
  }
  return flags;
}

function defineServices(options: PreviewOptions): Record<PreviewServiceName, ServiceDefinition> {
  const backendPort = options.backendPort ?? PREVIEW_DEFAULTS.backendPort;
  const frontendPort = options.frontendPort ?? PREVIEW_DEFAULTS.frontendPort;
  const frontendUrl = `http://localhost:${frontendPort}`;
  return {
    [PreviewServiceName.Backend]: {
      name: PreviewServiceName.Backend,
      root: 'backend',
      // Node resolves localhost to ::1 first and the API listens on IPv4: QA's requests were refused
      // (run-8, G04: connect ECONNREFUSED ::1:3000). The browser's site keeps localhost.
      url: `http://${LOCAL_HOST}:${backendPort}`,
      command: 'npm',
      args: ['run', 'dev'],
      // The product's own .env supplies the database; the preview sets where it is served
      // from and opens the test-support routes the QA suites seed data with.
      // Both names: the skeleton's setting and the one an architect's contract may choose (run-3: TEST_SUPPORT).
      env: {
        PORT: String(backendPort),
        CORS_ORIGIN: frontendUrl,
        // Files the API serves are addressed absolutely, as an S3 bucket would be: the site on
        // another origin loads them as they come (run-6: a relative /files URL was a broken image).
        // The base is the API's media route (GET /media/{key}), the one home of the address
        // (run-11: a /files base here made every photo URL of the preview a 404, B-03 blocked).
        FILES_BASE_URL: `http://localhost:${backendPort}/media`,
        ...TEST_SUPPORT_DEFAULTS,
      },
      readEnv: readTestSupportFlags,
    },
    [PreviewServiceName.Frontend]: {
      name: PreviewServiceName.Frontend,
      root: 'frontend',
      url: frontendUrl,
      command: 'npm',
      args: ['start', '--', '--port', String(frontendPort), '--host', LOCAL_HOST],
      env: {},
    },
  };
}

export class ProductPreview {
  private readonly options: PreviewOptions;
  private readonly servers: Readonly<Record<PreviewServiceName, PreviewServer>>;
  /** The worktree served instead of main (an Agent lab experiment), with its name. */
  private served: ServedExperiment | null = null;

  constructor(options: PreviewOptions) {
    this.options = options;
    const definitions = defineServices(options);
    const tools = {
      spawn: options.spawnServer ?? spawnServer,
      probe: options.probe ?? probeHttp,
      readyTimeoutMs: options.readyTimeoutMs ?? PREVIEW_DEFAULTS.readyTimeoutMs,
      probeEveryMs: options.probeEveryMs ?? PREVIEW_DEFAULTS.probeEveryMs,
    };
    this.servers = {
      [PreviewServiceName.Backend]: new PreviewServer(
        definitions[PreviewServiceName.Backend],
        tools
      ),
      [PreviewServiceName.Frontend]: new PreviewServer(
        definitions[PreviewServiceName.Frontend],
        tools
      ),
    };
  }

  private get backend(): PreviewServer {
    return this.servers[PreviewServiceName.Backend];
  }

  /** Where the QA suites find the running product (qa-playwright: API_URL, BASE_URL). */
  get urls(): { readonly apiUrl: string; readonly baseUrl: string } {
    return {
      apiUrl: this.backend.definition.url,
      baseUrl: this.servers[PreviewServiceName.Frontend].definition.url,
    };
  }

  describeStatus(): PreviewStatus {
    return {
      available: true,
      services: [PreviewServiceName.Frontend, PreviewServiceName.Backend].map(name =>
        this.servers[name].describe()
      ),
      revision: this.options.repository?.readRevision()?.slice(0, SHORT_REVISION) ?? null,
      servedFrom: this.served?.name ?? null,
      servedOnMocks: this.served?.mocks === true,
    };
  }

  describeService(name: PreviewServiceName) {
    return this.servers[name].describe();
  }

  /** Where the dev servers run from: an experiment's worktree, or the product repository (main). */
  private get root(): string {
    return this.served?.root ?? this.options.workspaceRoot;
  }

  /**
   * Serves an experiment's worktree (its code on the same ports), or main again (null): both
   * services restart there. A database with another branch's migrations is created anew by the
   * environment, as after any foreign migrations.
   */
  async serve(experiment: ServedExperiment | null): Promise<void> {
    await this.stop();
    this.served = experiment;
    // A frontend on contract mocks needs no backend (test mode, FE-DATA-07).
    await this.start(experiment?.mocks ? [PreviewServiceName.Frontend] : BOTH);
  }

  /** Starts the services that are not running; the backend migrates its database first. */
  async start(names: readonly PreviewServiceName[] = BOTH): Promise<void> {
    await Promise.all(names.map(name => this.startOne(name)));
  }

  async stop(names: readonly PreviewServiceName[] = BOTH): Promise<void> {
    await Promise.all(names.map(name => this.servers[name].stop()));
  }

  async restart(names: readonly PreviewServiceName[] = BOTH): Promise<void> {
    await this.stop(names);
    await this.start(names);
  }

  /**
   * A task became DONE. A backend task may have added a migration: apply it (the
   * dev server reloads the code by itself). A service that crashed on an earlier,
   * unfinished change is started again now that the change is complete.
   */
  async followTaskDone(task: Pick<Task, 'role'>): Promise<void> {
    const name = SERVICE_OF_ROLE[task.role];
    if (name) await this.follow(name);
  }

  /**
   * main changed in these top-level folders (a task was merged): the backend applies
   * new migrations (the dev servers reload code by themselves), and a server that
   * crashed on an earlier change is started again.
   */
  async followMerge(layers: readonly string[], files: readonly string[] = []): Promise<void> {
    for (const name of PREVIEW_SERVICE_NAMES.filter(service =>
      layers.includes(this.servers[service].definition.root)
    ))
      await this.follow(name);
    await this.followStaticFiles(files);
  }

  /**
   * Merged static files (mockups, brand pictures) are served only after the frontend builds again
   * (run-8): it builds and is waited for; a server that still does not serve them restarts.
   */
  private async followStaticFiles(files: readonly string[]): Promise<void> {
    const frontend = this.servers[PreviewServiceName.Frontend];
    if (frontend.currentState !== PreviewServiceState.Running) return;
    const statics = new StaticFiles({
      ...this.options.staticFiles,
      folder: frontend.definition.root,
      repositoryRoot: this.root,
      siteUrl: frontend.definition.url,
    });
    const served = statics.listServed(files);
    if (!served.length || (await statics.refresh(served))) return;
    await this.restart([PreviewServiceName.Frontend]);
    await this.waitForBoth(
      Date.now() + (this.options.readyTimeoutMs ?? PREVIEW_DEFAULTS.readyTimeoutMs)
    );
  }

  /** A crashed server starts again; a running backend applies new migrations. */
  private async follow(name: PreviewServiceName): Promise<void> {
    const state = this.servers[name].currentState;
    if (state === PreviewServiceState.Failed) await this.startOne(name);
    else if (name === PreviewServiceName.Backend && state !== PreviewServiceState.Stopped)
      await this.migrate();
  }

  /** Starts what is not running and waits until both answer (QA tests the running product). */
  async ensureRunning(
    timeoutMs = this.options.readyTimeoutMs ?? PREVIEW_DEFAULTS.readyTimeoutMs
  ): Promise<boolean> {
    const down = PREVIEW_SERVICE_NAMES.filter(name => isDown(this.servers[name].currentState));
    if (down.length) await this.start(down);
    else if (!(await this.checkDatabase())) return false;
    return this.waitForBoth(Date.now() + timeoutMs);
  }

  /** A running server is not yet a working product: its database must be there (run-3, B-01: /health 500). */
  private async checkDatabase(): Promise<boolean> {
    const { environment } = this.options;
    if (!environment || this.backend.currentState === PreviewServiceState.Stopped) return true;
    const database = this.noteFixed(this.backend, await environment.repairDatabase());
    if (database.problems.length) {
      this.backend.fail(database.problems.join('; '));
      return false;
    }
    if (database.fixed.length) await this.migrate();
    return true;
  }

  private async waitForBoth(deadline: number): Promise<boolean> {
    for (;;) {
      const states = PREVIEW_SERVICE_NAMES.map(name => this.servers[name].currentState);
      if (states.every(state => state === PreviewServiceState.Running)) return true;
      if (states.some(isDown) || Date.now() > deadline) return false;
      await pause(this.options.probeEveryMs ?? PREVIEW_DEFAULTS.probeEveryMs);
    }
  }

  private async startOne(name: PreviewServiceName): Promise<void> {
    const server = this.servers[name];
    if (server.isActive()) return;
    const { root, url } = server.definition;
    const cwd = join(this.root, root);
    const generation = server.beginStart();
    if (!existsSync(join(cwd, DEPENDENCIES)))
      return server.fail(
        `${root}/node_modules is missing: run npm install in ${root}/ of the product repository`
      );
    if (!(await this.freePort(server, Number(new URL(url).port)))) return undefined;
    if (!server.isCurrent(generation)) return undefined; // stopped meanwhile
    if (name === PreviewServiceName.Backend) await this.migrate();
    if (!server.isCurrent(generation)) return undefined; // stopped meanwhile
    return server.launch(cwd, generation, this.chooseArguments(name, cwd));
  }

  /**
   * A frontend in test mode runs its `mock` configuration; a task that calls no API writes no
   * mocks, and its branch is served as it is, without the backend.
   */
  private chooseArguments(name: PreviewServiceName, cwd: string): readonly string[] {
    const mocks = name === PreviewServiceName.Frontend && this.served?.mocks === true;
    return mocks && hasMockConfiguration(cwd) ? MOCK_CONFIGURATION : [];
  }

  /** A leftover dev server of an earlier orchestrator (or of another run) may hold the port. */
  private async freePort(server: PreviewServer, port: number): Promise<boolean> {
    const { environment } = this.options;
    if (!environment || !port) return true;
    const freed = this.noteFixed(server, await environment.freePort(port));
    if (freed.problems.length) server.fail(freed.problems.join('; '));
    return freed.problems.length === 0;
  }

  /** Applies the product's migrations (fastify-postgres: npm run migrate). */
  private async migrate(): Promise<void> {
    const { backend } = this;
    const { environment } = this.options;
    const database = environment
      ? this.noteFixed(backend, await environment.repairDatabase())
      : null;
    if (database?.problems.length)
      return backend.append(`migrations not run: ${database.problems.join('; ')}`);
    backend.append(`$ ${MIGRATE.command} ${MIGRATE.args.join(' ')}`);
    const cwd = join(this.root, backend.definition.root);
    const env = { ...process.env, ...backend.definition.env, NO_COLOR: '1' };
    const { code, output } = await (this.options.runCommand ?? runCommand)({
      ...MIGRATE,
      cwd,
      env,
    });
    backend.append(output);
    if (code === 0) return this.setUp(cwd, env);
    const hint = environment
      ? 'see the lines above'
      : 'is the product database running? (cd backend && npm run db:up)';
    return backend.append(`migrations failed (code ${code}); ${hint}`);
  }

  /** Runs the product's installation steps after its migrations. */
  private async setUp(cwd: string, env: NodeJS.ProcessEnv): Promise<void> {
    const { backend } = this;
    backend.append(`$ ${SET_UP.command} ${SET_UP.args.join(' ')}`);
    const { code, output } = await (this.options.runCommand ?? runCommand)({ ...SET_UP, cwd, env });
    backend.append(output);
    if (code !== 0) backend.append(`setup failed (code ${code}); see the lines above`);
  }

  /** Writes what the Factory fixed in the environment into the service's log. */
  private noteFixed(server: PreviewServer, report: EnvironmentReport): EnvironmentReport {
    for (const line of report.fixed) server.append(`fixed by the Factory: ${line}`);
    return report;
  }

  /** Why the product does not run, in one line per service (TESTING tells it to the person). */
  describeProblem(): string | null {
    const down = PREVIEW_SERVICE_NAMES.filter(
      name => this.servers[name].currentState !== PreviewServiceState.Running
    );
    return down.length
      ? down.map(name => `${name}: ${this.servers[name].describeProblem()}`).join('; ')
      : null;
  }
}

/** No product repository (fake provider): there is nothing to run. */
export const NO_PREVIEW: PreviewStatus = { available: false, services: [], revision: null };
