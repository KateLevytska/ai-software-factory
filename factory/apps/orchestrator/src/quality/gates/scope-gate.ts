// scope: changed files stay inside the role's root and leave the rules it is checked against untouched.
import type { AgentResult } from '../../runtime/provider.ts';
import {
  failGate,
  normalizePath,
  passGate,
  summarizeItems,
  toPrefix,
  type GateVerdict,
} from './verdict.ts';

export interface ScopeRules {
  /** Repository-relative root the role may change, e.g. "frontend". */
  readonly root: string;
  /** Paths (relative to root) the agent must not edit: quality configuration and dependencies. */
  readonly protectedFiles: readonly string[];
  /** Root-relative prefixes owned by generators, edited only through their command. */
  readonly generatedPrefixes: readonly string[];
  /** Roles without a stack: the repository-relative roots they may change instead of `root` (empty = read-only). */
  readonly roots?: readonly string[];
}

export const DEFAULT_FRONTEND_SCOPE: ScopeRules = {
  root: 'frontend',
  protectedFiles: [
    'eslint.config.js',
    '.prettierrc',
    'tsconfig.json',
    'tsconfig.app.json',
    'tsconfig.spec.json',
    'package.json',
    'package-lock.json',
  ],
  generatedPrefixes: [],
};

const PARENT = '..';

const isOutsideRepository = (path: string): boolean =>
  path.startsWith('/') || path.split('/').includes(PARENT);

/** Why a path inside the role's root is still out of bounds, or null. */
function findInnerViolation(inner: string, rules: ScopeRules): string | null {
  if (rules.protectedFiles.includes(inner)) return 'protected quality configuration';
  if (rules.generatedPrefixes.some(generated => inner.startsWith(generated)))
    return 'generated code, regenerate instead';
  return null;
}

export function scopeGate(
  result: Pick<AgentResult, 'changedFiles'>,
  rules: ScopeRules
): GateVerdict {
  const prefixes = (rules.roots ?? [rules.root]).map(toPrefix);
  const where = prefixes.length ? prefixes.join(', ') : 'nowhere (read-only role)';
  const findViolation = (path: string): string | null => {
    if (isOutsideRepository(path)) return 'path escapes the repository';
    const prefix = prefixes.find(candidate => path.startsWith(candidate));
    return prefix ? findInnerViolation(path.slice(prefix.length), rules) : `outside ${where}`;
  };
  const violations = result.changedFiles
    .map(file => ({ file, violation: findViolation(normalizePath(file.path)) }))
    .filter(entry => entry.violation !== null)
    .map(entry => `${entry.file.path}: ${entry.violation}`);
  if (violations.length)
    return failGate(
      `${violations.length} file(s) out of scope: ${summarizeItems(violations)}`,
      violations.map(message => ({ message }))
    );
  return passGate(`${result.changedFiles.length} file(s) inside ${where}`);
}
