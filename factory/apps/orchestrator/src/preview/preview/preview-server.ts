// One dev server of Product preview (the backend or the frontend): its state, its log, and its
// process — started, probed until it answers, stopped with its whole process group.
import type { ChildProcess } from 'node:child_process';
import {
  PreviewServiceState,
  type PreviewService,
  type PreviewServiceName,
} from '../../../../../packages/contracts/src/index.ts';
import {
  pause,
  type HttpProbe,
  type PreviewCommand,
  type ServerSpawner,
} from './preview-processes.ts';

/** What a service is: where it lives in the repository, where it answers, how it starts. */
export interface ServiceDefinition {
  readonly name: PreviewServiceName;
  readonly root: string;
  readonly url: string;
  readonly command: string;
  readonly args: readonly string[];
  readonly env: NodeJS.ProcessEnv;
  /** Settings read from the service's folder when it starts; they win over `env`. */
  readonly readEnv?: (cwd: string) => NodeJS.ProcessEnv;
}

export interface ServerTools {
  readonly spawn: ServerSpawner;
  readonly probe: HttpProbe;
  readonly readyTimeoutMs: number;
  readonly probeEveryMs: number;
}

const LOG_LINES = 200;
const KILL_AFTER_MS = 5000;
/** Terminal colour and cursor codes (ESC [ … letter). */
const ESCAPE = 0x1b;
const ANSI = new RegExp(`${String.fromCharCode(ESCAPE)}\\[[0-9;?]*[ -/]*[@-~]`, 'g');
const QUIET_ENV = { FORCE_COLOR: '0', NO_COLOR: '1' };

/** Signals the whole process group of a dev server, or the server alone when it has none. */
function signalGroup(child: ChildProcess, signal: NodeJS.Signals): void {
  try {
    if (!child.pid) throw new Error('no pid');
    process.kill(-child.pid, signal);
  } catch {
    child.kill(signal);
  }
}

export class PreviewServer {
  readonly definition: ServiceDefinition;
  private readonly tools: ServerTools;
  private state = PreviewServiceState.Stopped;
  private startedAt: string | null = null;
  private detail: string | null = null;
  private readonly log: string[] = [];
  private child: ChildProcess | null = null;
  private stopping = false;
  /** Bumps on every start: a probe or an exit of an older process is ignored. */
  private generation = 0;

  constructor(definition: ServiceDefinition, tools: ServerTools) {
    this.definition = definition;
    this.tools = tools;
  }

  get currentState(): PreviewServiceState {
    return this.state;
  }

  /** Why the service does not run: its last failure, or its state. */
  describeProblem(): string {
    return this.detail ?? this.state;
  }

  describe(): PreviewService {
    return {
      name: this.definition.name,
      state: this.state,
      url: this.definition.url,
      root: `${this.definition.root}/`,
      startedAt: this.startedAt,
      detail: this.detail,
      log: [...this.log],
    };
  }

  isActive(): boolean {
    return (
      Boolean(this.child) &&
      (this.state === PreviewServiceState.Running || this.state === PreviewServiceState.Starting)
    );
  }

  /** A new start: earlier probes and exits no longer count. Returns its generation. */
  beginStart(): number {
    this.generation += 1;
    this.state = PreviewServiceState.Starting;
    this.detail = null;
    this.startedAt = new Date().toISOString();
    this.stopping = false;
    return this.generation;
  }

  isCurrent(generation: number): boolean {
    return generation === this.generation;
  }

  /** Spawns the dev server of this start and probes it until it answers. */
  /** Starts the dev server; `extraArgs` follow the definition's (the frontend's mock configuration). */
  launch(cwd: string, generation: number, extraArgs: readonly string[] = []): void {
    const { command, env, readEnv } = this.definition;
    const args = [...this.definition.args, ...extraArgs];
    this.append(`$ ${command} ${args.join(' ')}`);
    const server: PreviewCommand = {
      command,
      args,
      cwd,
      env: { ...process.env, ...env, ...readEnv?.(cwd), ...QUIET_ENV },
    };
    try {
      this.child = this.tools.spawn(server);
    } catch (error) {
      this.fail(error instanceof Error ? error.message : String(error));
      return;
    }
    this.follow(this.child, generation);
    void this.waitReady(generation);
  }

  private follow(child: ChildProcess, generation: number): void {
    const onData = (chunk: Buffer | string) => this.append(String(chunk));
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    child.on('error', error => {
      if (this.isCurrent(generation)) this.fail(error.message);
    });
    child.on('exit', (code, signal) => {
      if (!this.isCurrent(generation)) return;
      this.child = null;
      if (this.stopping) this.markStopped();
      else this.fail(`exited (${signal ?? `code ${code}`}); see its log`);
    });
  }

  private isStarting(generation: number): boolean {
    return this.isCurrent(generation) && this.state === PreviewServiceState.Starting;
  }

  private async waitReady(generation: number): Promise<void> {
    const deadline = Date.now() + this.tools.readyTimeoutMs;
    while (await this.isStillWaiting(generation, deadline)) await pause(this.tools.probeEveryMs);
  }

  /** One probe: running when it answers, failed past the deadline; true while it should be probed again. */
  private async isStillWaiting(generation: number, deadline: number): Promise<boolean> {
    if (!this.isStarting(generation)) return false;
    const answered = await this.tools.probe(this.definition.url);
    if (answered && this.isStarting(generation)) this.state = PreviewServiceState.Running;
    if (answered) return false;
    if (Date.now() > deadline) this.fail(`did not answer on ${this.definition.url} in time`);
    return this.isStarting(generation);
  }

  async stop(): Promise<void> {
    const child = this.child;
    this.stopping = true;
    if (!child || child.exitCode !== null) {
      this.generation += 1;
      this.child = null;
      this.markStopped();
      return;
    }
    const exited = new Promise<void>(resolve => child.once('exit', () => resolve()));
    signalGroup(child, 'SIGTERM');
    const timer = setTimeout(() => signalGroup(child, 'SIGKILL'), KILL_AFTER_MS);
    await exited;
    clearTimeout(timer);
  }

  private markStopped(): void {
    this.state = PreviewServiceState.Stopped;
    this.detail = null;
  }

  fail(detail: string): void {
    this.state = PreviewServiceState.Failed;
    this.detail = detail;
    this.append(detail);
  }

  append(text: string): void {
    const lines = text
      .replace(ANSI, '')
      .split(/\r?\n/)
      .filter(line => line.trim());
    this.log.push(...lines.map(line => line.trimEnd()));
    if (this.log.length > LOG_LINES) this.log.splice(0, this.log.length - LOG_LINES);
  }
}
