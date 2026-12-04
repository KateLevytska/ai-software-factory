// Runs one gate command in the workspace: shell string from the stack profile,
// non-interactive environment, time limit, cancellation, bounded output.
import { spawn } from 'node:child_process';

export interface CommandOutcome {
  readonly command: string;
  readonly exitCode: number | null;
  readonly timedOut: boolean;
  readonly aborted: boolean;
  readonly durationMs: number;
  /** stdout only (machine-readable output such as `--json`). */
  readonly stdout: string;
  /** stdout + stderr in arrival order, capped to the last `maxOutput` characters. */
  readonly output: string;
}

export interface CommandOptions {
  readonly cwd: string;
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
  readonly env?: Readonly<Record<string, string>>;
  readonly maxOutput?: number;
}

/** Terminal colour and cursor codes (ESC [ … letter). */
/** Characters of output a command keeps (its tail). */
const DEFAULT_MAX_OUTPUT = 200_000;
/** Standard output keeps more: machine-readable reports (JSON findings) are printed there. */
const STDOUT_SHARE = 5;
const ESCAPE = 0x1b;
const ANSI = new RegExp(`${String.fromCharCode(ESCAPE)}\\[[0-9;?]*[ -/]*[@-~]`, 'g');

export function runCommand(command: string, options: CommandOptions): Promise<CommandOutcome> {
  const maxOutput = options.maxOutput ?? DEFAULT_MAX_OUTPUT;
  const started = Date.now();
  return new Promise(resolve => {
    const child = spawn(command, {
      cwd: options.cwd,
      shell: true,
      detached: process.platform !== 'win32', // own process group, so the whole tree can be killed
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        CI: '1',
        FORCE_COLOR: '0',
        NO_COLOR: '1',
        NG_CLI_ANALYTICS: 'false',
        NG_FORCE_TTY: 'false',
        ...options.env,
      },
    });
    let output = '';
    let stdout = '';
    let timedOut = false;
    let aborted = false;
    const append = (chunk: Buffer, isStdout: boolean) => {
      const text = chunk.toString('utf8').replace(ANSI, '');
      output = (output + text).slice(-maxOutput);
      if (isStdout) stdout = (stdout + text).slice(-maxOutput * STDOUT_SHARE);
    };
    child.stdout.on('data', (buffer: Buffer) => append(buffer, true));
    child.stderr.on('data', (buffer: Buffer) => append(buffer, false));

    const kill = () => {
      try {
        if (child.pid && process.platform !== 'win32') process.kill(-child.pid, 'SIGTERM');
        else child.kill('SIGTERM');
      } catch {
        /* already exited */
      }
    };
    const timer = setTimeout(() => ((timedOut = true), kill()), options.timeoutMs);
    const onAbort = () => ((aborted = true), kill());
    if (options.signal?.aborted) onAbort();
    else options.signal?.addEventListener('abort', onAbort, { once: true });

    const finish = (exitCode: number | null) => {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onAbort);
      resolve({
        command,
        exitCode,
        timedOut,
        aborted,
        durationMs: Date.now() - started,
        stdout,
        output,
      });
    };
    child.on('error', error => {
      output += `\n${error.message}`;
      finish(null);
    });
    child.on('close', code => finish(code));
  });
}

/** Last lines of the output that explain a failure, for diagnostics and REWORK feedback. */
export function extractFailure(output: string, maxLines = 25, maxChars = 2000): string {
  const lines = output
    .split(/\r?\n/)
    .map(part => part.trimEnd())
    .filter(text => text.trim() !== '');
  const errors = lines.filter(
    line =>
      /error|fail|✗|×|expected|traceback|Code style issues|would reformat|not up to date/i.test(
        line
      ) && !/deprecat/i.test(line)
  );
  const warnings = lines.filter(line => /warning/i.test(line) && !/deprecat/i.test(line));
  // The errors explain a failure best, then the warnings, then whatever the command printed last.
  const explaining = [errors, warnings, lines].find(group => group.length) ?? [];
  const picked = explaining.slice(-maxLines).join('\n');
  return picked.length > maxChars ? `…${picked.slice(-maxChars)}` : picked;
}
