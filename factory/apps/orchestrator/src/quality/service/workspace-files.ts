// The product files a Quality Service judges: repository paths resolved inside the layer, a
// fingerprint of its sources (unchanged sources reuse command results) and its newest coverage report.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseIstanbul, parseLcov, type CoverageMap, type WorkspaceView } from '../gates.ts';

/** Folders of tools, builds and caches: not sources. */
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  '.angular',
  'coverage',
  '.git',
  'out-tsc',
  '.vscode',
  '.idea',
  '.venv',
  'venv',
  '__pycache__',
  '.mypy_cache',
  '.ruff_cache',
  '.pytest_cache',
  'htmlcov',
]);
const ROOT_OUTPUT_DIRS = new Set(['reports', 'test-results', 'playwright-report']);
const COVERAGE_DIR = 'coverage';
const ISTANBUL_REPORT = 'coverage-final.json';
const LCOV_REPORT = 'lcov.info';
/** How deep under coverage/ a report may be (coverage/<runner>/<project>/…). */
const COVERAGE_DEPTH = 3;
const JSON_FILE = '.json';

interface FoundFile {
  readonly path: string;
  readonly modified: number;
}

/** Files under a folder whose name passes `accept`, walking at most `depth` levels down. */
function listFiles(dir: string, accept: (name: string) => boolean, depth: number): FoundFile[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    const stats = statSync(path);
    if (stats.isDirectory()) return depth > 0 ? listFiles(path, accept, depth - 1) : [];
    return accept(name) ? [{ path, modified: stats.mtimeMs }] : [];
  });
}

/** Newest first; at the same time Istanbul JSON before lcov. */
const compareReports = (left: FoundFile, right: FoundFile): number =>
  right.modified - left.modified || (left.path.endsWith(JSON_FILE) ? -1 : 1);

export class WorkspaceFiles {
  /** The layer root in the copy of the repository being judged (frontend/, backend/, qa/). */
  readonly layerRoot: string;
  /** Repository-relative root of the layer, e.g. "frontend". */
  private readonly layer: string;

  constructor(layerRoot: string, layer: string) {
    this.layerRoot = layerRoot;
    this.layer = layer.replace(/\/$/, '');
  }

  /** Repository-relative paths (frontend/…, backend/…) resolved inside the layer root. */
  createView(): WorkspaceView {
    return {
      exists: path => existsSync(this.resolvePath(path)),
      read: path => {
        const file = this.resolvePath(path);
        return existsSync(file) ? readFileSync(file, 'utf8') : null;
      },
    };
  }

  /** A path of another layer (QA citing backend/… tests of the task it verifies) resolves from the repository root. */
  private resolvePath(repoPath: string): string {
    const path = repoPath.replace(/\\/g, '/');
    const prefix = `${this.layer}/`;
    const inLayer = join(
      this.layerRoot,
      path.startsWith(prefix) ? path.slice(prefix.length) : path
    );
    const repoRoot = this.layerRoot.endsWith(this.layer)
      ? this.layerRoot.slice(0, -this.layer.length) || '.'
      : null;
    if (path.startsWith(prefix) || existsSync(inLayer) || !repoRoot) return inLayer;
    return join(repoRoot, path);
  }

  /** Content fingerprint of the layer's sources (paths, sizes, modification times). */
  computeFingerprint(): string {
    const hash = createHash('sha1');
    hash.update(`${this.layerRoot}\n`);
    for (const file of this.listSources(this.layerRoot)) hash.update(file);
    return hash.digest('hex');
  }

  private listSources(dir: string): string[] {
    return readdirSync(dir)
      .sort()
      .filter(
        name => !SKIP_DIRS.has(name) && (dir !== this.layerRoot || !ROOT_OUTPUT_DIRS.has(name))
      )
      .flatMap(name => {
        const path = join(dir, name);
        const stats = statSync(path);
        if (stats.isDirectory()) return this.listSources(path);
        return [`${relative(this.layerRoot, path)}:${stats.size}:${stats.mtimeMs}\n`];
      });
  }

  /** Newest coverage report under <layer>/coverage: Istanbul JSON or lcov. */
  readCoverage(): CoverageMap | null {
    const dir = join(this.layerRoot, COVERAGE_DIR);
    if (!existsSync(dir)) return null;
    const isReport = (name: string) => name === ISTANBUL_REPORT || name === LCOV_REPORT;
    const newest = listFiles(dir, isReport, COVERAGE_DEPTH).sort(compareReports)[0];
    if (!newest) return null;
    const text = readFileSync(newest.path, 'utf8');
    return newest.path.endsWith(JSON_FILE)
      ? parseIstanbul(text, this.layerRoot)
      : parseLcov(text, this.layerRoot);
  }
}
