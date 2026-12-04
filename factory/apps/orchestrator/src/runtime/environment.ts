// The environment of the product repository, kept by the Factory itself (run-3,
// cases 11–13): the database container of this repository, the database its .env
// names, and the ports of Product preview. What the Factory can fix it fixes (and
// says so); a person is asked only for what it cannot do itself, with one action.
// Leftovers of other Factory repositories (an earlier run's database container or
// dev server) are the Factory's own processes: they are stopped, never foreign ones.
import { dirname, join, resolve, sep } from 'node:path';
import { DatabaseRepair } from './environment/database-repair.ts';
import { ReportBuilder, type EnvironmentReport } from './environment/environment-report.ts';
import {
  isPortInUse,
  LocalProcesses,
  runShell,
  waitFor,
  type Shell,
} from './environment/local-processes.ts';

export type { EnvironmentReport } from './environment/environment-report.ts';
export type { Shell } from './environment/local-processes.ts';
export {
  readComposeProject,
  parseDatabaseUrl,
  readEnvFile,
  readInstallationSettings,
} from './environment/product-files.ts';

export interface EnvironmentOptions {
  /** The product repository (workspace/hotel-booking-app). */
  readonly workspaceRoot: string;
  /** Where the Factory keeps product repositories and their worktrees (workspace/): processes started there are its own. */
  readonly factoryWorkspace?: string;
  /** Replaced in tests. */
  readonly shell?: Shell;
  readonly portInUse?: (port: number) => Promise<boolean>;
  readonly wait?: (ms: number) => Promise<void>;
}

const BACKEND = 'backend';

export class ProductEnvironment {
  private readonly options: EnvironmentOptions;
  private readonly shell: Shell;
  private readonly processes: LocalProcesses;

  constructor(options: EnvironmentOptions) {
    this.options = options;
    this.shell = options.shell ?? runShell;
    this.processes = new LocalProcesses({
      shell: this.shell,
      portInUse: options.portInUse ?? isPortInUse,
      wait: options.wait ?? waitFor,
      cwd: options.workspaceRoot,
    });
  }

  private get factoryWorkspace(): string {
    return resolve(this.options.factoryWorkspace ?? dirname(this.options.workspaceRoot));
  }

  /** Is this path inside the Factory's workspace (a product repository or a worktree)? */
  private isFactoryPath(path: string): boolean {
    const resolved = resolve(path);
    return resolved === this.factoryWorkspace || resolved.startsWith(this.factoryWorkspace + sep);
  }

  /**
   * The product database: .env present, Docker running, the port free of other Factory
   * repositories' containers, this repository's container up, the database of
   * DATABASE_URL created. Idempotent: run it before migrations and before gates.
   */
  async repairDatabase(): Promise<EnvironmentReport> {
    const report = new ReportBuilder();
    await new DatabaseRepair({
      backend: join(this.options.workspaceRoot, BACKEND),
      shell: this.shell,
      processes: this.processes,
      report,
      isFactoryPath: path => this.isFactoryPath(path),
    }).repair();
    return report.build();
  }

  /**
   * A port Product preview needs: free, or held by a leftover dev server of the Factory
   * (an earlier orchestrator, another run's repository), which is stopped.
   */
  async freePort(port: number): Promise<EnvironmentReport> {
    const report = new ReportBuilder();
    if (!(await this.processes.isPortInUse(port))) return report.build();
    const pids = await this.processes.listListeners(port);
    if (!pids.length)
      report.noteProblem(
        `port ${port} is in use by another program: stop it, then start the service again`
      );
    for (const pid of pids) await this.stopLeftover(pid, port, report);
    if (pids.length && !report.hasProblems() && !(await this.processes.waitForFreePort(port)))
      report.noteProblem(`port ${port} is still in use after stopping the leftover server`);
    return report.build();
  }

  /** A dev server the Factory left running is stopped; anybody else's is a person's to stop. */
  private async stopLeftover(pid: number, port: number, report: ReportBuilder): Promise<void> {
    const cwd = await this.processes.readWorkingDir(pid);
    if (cwd && this.isFactoryPath(cwd)) {
      await this.processes.terminate(pid);
      report.noteFixed(
        `stopped a leftover Factory dev server on port ${port} (pid ${pid}, ${cwd})`
      );
      return;
    }
    const command = await this.processes.readCommand(pid);
    report.noteProblem(
      `port ${port} is held by ${command ?? 'a program'} (pid ${pid}${cwd ? `, ${cwd}` : ''}), not by the Factory: stop it, then start the service again`
    );
  }
}

/**
 * Failures of a gate that no change of the agent can fix (run-3, case 9): the Factory's
 * environment, not the code.
 */
const ENVIRONMENT_SIGNATURES: readonly RegExp[] = [
  /ERR_UNKNOWN_FILE_EXTENSION/,
  /ECONNREFUSED/,
  /database "[^"]+" does not exist/,
  /password authentication failed/,
  /Cannot connect to the Docker daemon|Is the docker daemon running/i,
  /Node\.js version v?\d+\.\d+\.\d+ (?:detected|is not supported)|requires a minimum Node\.js version/i,
  /EADDRINUSE/,
  /command not found|: not found$|ENOENT[^\n]*spawn/m,
  /npm (?:error|ERR!) code (?:E403|ENOTFOUND|EAI_AGAIN|ECONNRESET)/,
];
const LINE_LENGTH = 240;

/** The line of a gate's output that shows an environment failure, or null. */
export function findEnvironmentFailure(text: string): string | null {
  const match = ENVIRONMENT_SIGNATURES.map(pattern => pattern.exec(text)).find(
    found => found !== null
  );
  if (!match) return null;
  const line = text.slice(text.lastIndexOf('\n', match.index) + 1).split('\n')[0] ?? match[0];
  return line.trim().slice(0, LINE_LENGTH);
}
