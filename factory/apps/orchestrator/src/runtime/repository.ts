// Repository Adapter (thesis 3.2, 3.5): every run knows the revision it started
// from and what it changed. Read-only git queries; publishing changes to a
// remote stays a separate, human-approved operation and is not offered here.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RunChanges } from '../../../../packages/contracts/src/index.ts';

const GIT_OUTPUT_BYTES = 33_554_432; // 32 MiB

export interface RepositoryAdapter {
  /** Current commit of the product repository, or null when there is none yet. */
  readRevision(): string | null;
  /** Tracked and untracked changes of the working tree relative to `base`. */
  readChanges(base: string): RunChanges | null;
}

export class GitRepository implements RepositoryAdapter {
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  private runGit(...args: string[]): string | null {
    try {
      return execFileSync('git', args, {
        cwd: this.root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        maxBuffer: GIT_OUTPUT_BYTES,
      });
    } catch {
      return null;
    }
  }

  readRevision(): string | null {
    return this.runGit('rev-parse', 'HEAD')?.trim() || null;
  }

  readChanges(base: string): RunChanges | null {
    const numstat = this.runGit('diff', '--numstat', base, '--', '.');
    if (numstat === null) return null;
    const files = numstat
      .split('\n')
      .filter(Boolean)
      .map(line => {
        const [added, deleted, ...path] = line.split('\t');
        // Binary files report "-": they count as changed with no line numbers.
        return {
          path: path.join('\t'),
          insertions: Number(added) || 0,
          deletions: Number(deleted) || 0,
        };
      });
    const untracked = (this.runGit('ls-files', '--others', '--exclude-standard', '--', '.') ?? '')
      .split('\n')
      .filter(Boolean);
    for (const path of untracked)
      files.push({ path, insertions: this.countLines(path), deletions: 0 });
    return {
      files,
      insertions: files.reduce((sum, file) => sum + file.insertions, 0),
      deletions: files.reduce((sum, file) => sum + file.deletions, 0),
    };
  }

  private countLines(path: string): number {
    try {
      const text = readFileSync(join(this.root, path), 'utf8');
      return text.length === 0 ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
    } catch {
      return 0;
    }
  }
}
