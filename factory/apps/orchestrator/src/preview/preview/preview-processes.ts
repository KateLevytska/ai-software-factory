// How Product preview runs things: a long-running dev server in its own process group, a short
// command to completion, and a probe whether something answers HTTP.
import { execFile, spawn, type ChildProcess } from 'node:child_process';

/** A command to run in a folder of the product repository. */
export interface PreviewCommand {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
  readonly env: NodeJS.ProcessEnv;
}

export type ServerSpawner = (server: PreviewCommand) => ChildProcess;
export type CommandRunner = (run: PreviewCommand) => Promise<{ code: number; output: string }>;
export type HttpProbe = (url: string) => Promise<boolean>;

const COMMAND_TIMEOUT_MS = 120_000;
const COMMAND_OUTPUT_BYTES = 4_194_304; // 4 MiB
const PROBE_TIMEOUT_MS = 1500;
const FAILED = 1;

// detached: the dev server gets its own process group, so stopping it also ends the processes it
// starts (ng serve → esbuild, node --watch → the app).
export const spawnServer: ServerSpawner = ({ command, args, cwd, env }) =>
  spawn(command, [...args], { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });

const readExitCode = (error: (Error & { code?: unknown }) | null): number => {
  if (!error) return 0;
  return typeof error.code === 'number' ? error.code : FAILED;
};

export const runCommand: CommandRunner = ({ command, args, cwd, env }) =>
  new Promise(resolve => {
    execFile(
      command,
      [...args],
      { cwd, env, timeout: COMMAND_TIMEOUT_MS, maxBuffer: COMMAND_OUTPUT_BYTES },
      (error, stdout, stderr) => {
        const silent = error && !stdout && !stderr ? error.message : '';
        resolve({ code: readExitCode(error), output: `${stdout}${stderr}${silent}` });
      }
    );
  });

/** Any HTTP answer, even 404: the server is up. */
export const probeHttp: HttpProbe = async url => {
  try {
    await fetch(url, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    return true;
  } catch {
    return false;
  }
};

export const pause = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
