// Lint on save (run-3, the product owner's idea): after an agent writes or edits a file,
// the Factory formats it with the layer's Prettier and fixes what ESLint can fix, at no
// token cost. What ESLint cannot fix comes back to the agent in one short note, so it is
// repaired while the agent still works on the file — not by a failed gate and a rework.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';

const FORMATTED = new Set(['.ts', '.mts', '.js', '.mjs', '.html', '.css', '.scss', '.json']);
const LINTED = new Set(['.ts', '.mts', '.html']);
const MAX_NOTE = 1500;

export interface SaveCheck {
  /** Layer root the tools ran in (relative to the repository), or null when the file has none. */
  readonly layer: string | null;
  readonly formatted: boolean;
  /** ESLint problems left after --fix, one per line; empty when clean or not linted. */
  readonly problems: readonly string[];
}

type Run = (
  bin: string,
  args: readonly string[],
  cwd: string
) => { status: number | null; stdout: string; stderr?: string };

const runTool: Run = (bin, args, cwd) => {
  const out = spawnSync(bin, args, {
    cwd,
    encoding: 'utf8',
    timeout: 60_000,
    env: {
      ...process.env,
      PATH: `${dirname(process.execPath)}${delimiter}${process.env['PATH'] ?? ''}`,
    },
  });
  return {
    status: out.status,
    stdout: `${out.stdout ?? ''}`,
    stderr: `${out.stderr ?? ''}${out.error ? ` ${out.error.message}` : ''}`,
  };
};

/** Nearest folder from the file up to the repository root that has the tool installed. */
function findLayer(file: string, root: string, tool: string): string | null {
  for (let dir = dirname(file); dir.startsWith(root); dir = dirname(dir)) {
    if (existsSync(join(dir, 'node_modules', '.bin', tool))) return dir;
    if (dir === root) break;
  }
  return null;
}

const NOTHING_CHECKED: SaveCheck = { layer: null, formatted: false, problems: [] };
const DEPENDENCIES = `/node_modules/`;
const PRETTIER = 'prettier';
const ESLINT = 'eslint';
interface LintReport {
  readonly filePath: string;
  readonly messages: readonly {
    line?: number;
    column?: number;
    message: string;
    ruleId?: string | null;
  }[];
}

const resolveToolPath = (layer: string, tool: string): string =>
  join(layer, 'node_modules', '.bin', tool);

/** The saved file in its layer: where the tools run and what they are given. */
interface SavedFile {
  readonly layer: string;
  /** The file relative to its layer. */
  readonly path: string;
  readonly extension: string;
}

/** Prettier --write; true when it formatted the file. */
function formatFile(saved: SavedFile, run: Run): boolean {
  const prettier = resolveToolPath(saved.layer, PRETTIER);
  if (!existsSync(prettier)) return false;
  return run(prettier, ['--write', '--log-level', 'warn', saved.path], saved.layer).status === 0;
}

/** ESLint --fix; the problems it could not fix. */
function lintFile(saved: SavedFile, run: Run): string[] {
  const eslint = resolveToolPath(saved.layer, ESLINT);
  if (!LINTED.has(saved.extension) || !existsSync(eslint)) return [];
  const lint = run(
    eslint,
    ['--fix', '--format', 'json', '--no-warn-ignored', saved.path],
    saved.layer
  );
  if (lint.status !== 0 && lint.status !== 1)
    return [
      `ESLint did not complete (exit ${String(lint.status)}): ${(lint.stderr || lint.stdout || 'no diagnostic').trim()}`,
    ];
  try {
    const reports = JSON.parse(lint.stdout) as LintReport[];
    return reports.flatMap(report =>
      report.messages.map(
        message =>
          `${relative(saved.layer, report.filePath)}:${message.line ?? 1}:${message.column ?? 1}: ${message.message} [${message.ruleId ?? 'parse-error'}]`
      )
    );
  } catch {
    return ['ESLint returned an invalid JSON report; run the lint gate to inspect its diagnostic.'];
  }
}

/** The saved file in the layer that has its tools, or null when it is not checked. */
function findSavedFile(fileArg: string, root: string): SavedFile | null {
  const file = isAbsolute(fileArg) ? fileArg : resolve(root, fileArg);
  const extension = extname(file);
  if (!FORMATTED.has(extension) || !existsSync(file) || file.includes(DEPENDENCIES)) return null;
  const layer = findLayer(file, root, PRETTIER) ?? findLayer(file, root, ESLINT);
  return layer ? { layer, path: relative(layer, file), extension } : null;
}

/** Formats and lint-fixes one saved file in its layer; never throws (a broken tool is the gates' business). */
export function checkSavedFile(fileArg: string, root: string, run: Run = runTool): SaveCheck {
  const saved = findSavedFile(fileArg, root);
  if (!saved) return NOTHING_CHECKED;
  const layer = relative(root, saved.layer) || '.';
  try {
    const formatted = formatFile(saved, run);
    return { layer, formatted, problems: lintFile(saved, run) };
  } catch {
    return { layer, formatted: false, problems: [] };
  }
}

/** The note the agent reads after its edit; null when there is nothing to say. */
export function saveNote(check: SaveCheck, file: string): string | null {
  if (!check.problems.length) return null;
  const list = check.problems.join('\n');
  return `[factory lint] ${file}: formatted and auto-fixed; ${check.problems.length} problem(s) left — fix them now (rule ids are in the conventions):\n${list.length > MAX_NOTE ? `${list.slice(0, MAX_NOTE)}\n…` : list}`;
}
