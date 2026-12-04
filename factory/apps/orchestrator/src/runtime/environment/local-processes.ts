// Processes and ports of this machine, as the environment repair sees them: who listens on a port,
// where a process runs, and how a leftover server of the Factory is stopped.
import { execFile } from 'node:child_process';
import { connect } from 'node:net';

export type Shell = (
  command: string,
  args: readonly string[],
  cwd: string
) => Promise<{ code: number; out: string }>;

export interface Listener {
  readonly pid: number;
  readonly command: string;
}

const MS_PER_SECOND = 1000;
const SHELL_TIMEOUT_MS = 180_000;
const SHELL_OUTPUT_BYTES = 4_194_304; // 4 MiB
/** Exit code of a command the shell could not run. */
const NOT_RUN = 127;
const LOCALHOST = '127.0.0.1';
const PORT_PROBE_MS = MS_PER_SECOND;
/** A stopped process releases its port a moment after it exits: up to 25 × 200 ms. */
export const RELEASE_POLLS = 25;
export const RELEASE_POLL_MS = 200;
const COMMAND_LENGTH = 120;
const DOCKER_FORWARD = /docker|vpnkit|com\.docke/i;
const KILL_CHECK = 0;

const readExitCode = (error: (Error & { code?: unknown }) | null): number => {
  if (!error) return 0;
  return typeof error.code === 'number' ? error.code : NOT_RUN;
};

export const runShell: Shell = (command, args, cwd) =>
  new Promise(done =>
    execFile(
      command,
      [...args],
      { cwd, timeout: SHELL_TIMEOUT_MS, maxBuffer: SHELL_OUTPUT_BYTES },
      (error, stdout, stderr) =>
        done({ code: readExitCode(error), out: `${stdout}${stderr}`.trim() })
    )
  );

export const isPortInUse = (port: number): Promise<boolean> =>
  new Promise<boolean>(done => {
    const socket = connect({ port, host: LOCALHOST });
    const finish = (used: boolean) => {
      socket.destroy();
      done(used);
    };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.setTimeout(PORT_PROBE_MS, () => finish(false));
  });

export const waitFor = (ms: number): Promise<void> =>
  new Promise<void>(done => setTimeout(done, ms));

/** Whether a process still runs. */
function isAlive(pid: number): boolean {
  try {
    process.kill(pid, KILL_CHECK);
    return true;
  } catch {
    return false;
  }
}

/** Sends a signal; false when the process is gone. */
function signalProcess(pid: number, signal: NodeJS.Signals): boolean {
  try {
    process.kill(pid, signal);
    return true;
  } catch {
    return false;
  }
}

export interface ProcessTools {
  readonly shell: Shell;
  readonly portInUse: (port: number) => Promise<boolean>;
  readonly wait: (ms: number) => Promise<void>;
  /** Where lsof and ps run. */
  readonly cwd: string;
}

export class LocalProcesses {
  private readonly tools: ProcessTools;

  constructor(tools: ProcessTools) {
    this.tools = tools;
  }

  isPortInUse(port: number): Promise<boolean> {
    return this.tools.portInUse(port);
  }

  /** Waits until the port is free, for as long as a stopped server takes to release it. */
  async waitForFreePort(port: number): Promise<boolean> {
    for (let poll = 0; poll < RELEASE_POLLS && (await this.isPortInUse(port)); poll++)
      await this.tools.wait(RELEASE_POLL_MS);
    return !(await this.isPortInUse(port));
  }

  async listListeners(port: number): Promise<number[]> {
    const { code, out } = await this.tools.shell(
      'lsof',
      ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'],
      this.tools.cwd
    );
    if (code !== 0) return [];
    return [
      ...new Set(
        out
          .split('\n')
          .map(Number)
          .filter(pid => Number.isInteger(pid) && pid > 0)
      ),
    ];
  }

  async findListener(port: number): Promise<Listener | null> {
    const [pid] = await this.listListeners(port);
    if (!pid) return null;
    return { pid, command: (await this.readCommand(pid)) ?? 'a program' };
  }

  /** Docker Desktop forwards a published container port through its own process. */
  isDockerForward(listener: Listener): boolean {
    return DOCKER_FORWARD.test(listener.command);
  }

  async readWorkingDir(pid: number): Promise<string | null> {
    const { code, out } = await this.tools.shell(
      'lsof',
      ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'],
      this.tools.cwd
    );
    if (code !== 0) return null;
    return (
      out
        .split('\n')
        .find(part => part.startsWith('n'))
        ?.slice(1) ?? null
    );
  }

  async readCommand(pid: number): Promise<string | null> {
    const { code, out } = await this.tools.shell(
      'ps',
      ['-o', 'command=', '-p', String(pid)],
      this.tools.cwd
    );
    return code === 0 && out.trim() ? out.trim().slice(0, COMMAND_LENGTH) : null;
  }

  /** SIGTERM, a moment to exit, then SIGKILL. */
  async terminate(pid: number): Promise<void> {
    if (!signalProcess(pid, 'SIGTERM')) return;
    for (let poll = 0; poll < RELEASE_POLLS && isAlive(pid); poll++)
      await this.tools.wait(RELEASE_POLL_MS);
    if (isAlive(pid)) signalProcess(pid, 'SIGKILL');
  }
}
