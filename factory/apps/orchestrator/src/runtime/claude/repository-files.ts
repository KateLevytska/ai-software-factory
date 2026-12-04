// The files of a product repository an agent changed, as git sees them: the evidence of a run.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { join } from 'node:path';

/** Room for the output of `git status` in a big repository. */
const GIT_OUTPUT_BYTES = 16_777_216; // 16 MiB
/** Length of the status columns before a path in `git status --porcelain`. */
const STATUS_WIDTH = 3;
const DELETED = /^( D|D )/;

/** The modification time of a file, or null when it is gone. */
function readModifiedTime(root: string, path: string): number | null {
  try {
    return statSync(join(root, path)).mtimeMs;
  } catch {
    return null;
  }
}

/** The output of `git status --porcelain`, or null outside a git repository. */
function readGitStatus(root: string): string | null {
  try {
    return execFileSync('git', ['status', '--porcelain=v1', '-uall', '-z'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: GIT_OUTPUT_BYTES,
    });
  } catch {
    return null; // not a git repository: nothing to compare
  }
}

/** Changed and untracked files of the repository with their modification times (git status). */
export function listChangedFiles(root: string): Map<string, number> {
  const status = readGitStatus(root);
  if (status === null) return new Map();
  const paths = status
    .split('\0')
    .filter(entry => entry.length > STATUS_WIDTH && !DELETED.test(entry))
    .map(entry => entry.slice(STATUS_WIDTH));
  const times = paths.map(path => [path, readModifiedTime(root, path)] as const);
  return new Map(times.filter((entry): entry is readonly [string, number] => entry[1] !== null));
}
