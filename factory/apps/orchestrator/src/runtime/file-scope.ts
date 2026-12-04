// Resolve symlinks before checking ownership, also for a file that does not exist yet.
import { existsSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

export function canonicalPath(path: string): string {
  let parent = resolve(path);
  const missing: string[] = [];
  while (!existsSync(parent) && dirname(parent) !== parent) {
    missing.unshift(relative(dirname(parent), parent));
    parent = dirname(parent);
  }
  return join(existsSync(parent) ? realpathSync(parent) : parent, ...missing);
}

export const isWithin = (path: string, root: string): boolean => {
  const value = relative(root, path);
  return value === '' || (!value.startsWith('..') && !isAbsolute(value));
};

/** Accept repository-relative paths from AC/results as well as layer-relative tool paths. */
export function resolveProductPath(root: string, cwd: string, target: string): string {
  const first = target.split('/')[0] ?? '';
  const fromRepository = first && first !== '.' && first !== '..' && existsSync(join(root, first));
  return canonicalPath(resolve(fromRepository ? root : cwd, target));
}
