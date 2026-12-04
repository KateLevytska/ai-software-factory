#!/usr/bin/env node
// Puts the product of a finished run aside, so that the next run starts from a fresh skeleton:
//   node tools/archive-run.mjs run-4
// workspace/<product> becomes workspace/run-4-<product>; the worktrees of its tasks move with it and
// git's links between them are repaired. The run's store (apps/orchestrator/run-4.db) stays in place.
// Stop the orchestrator and the console's Product preview first: they hold the folder open.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WORKTREES_DIR = '.worktrees';
const RUN_NAME = /^run-\d+[a-z]?$/;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const run = process.argv[2] ?? '';
if (!RUN_NAME.test(run)) fail('Usage: node tools/archive-run.mjs run-<number>');

const project = readFileSync(join(ROOT, 'factory/projects/hotel-booking/project.yaml'), 'utf8');
const workspacePath = /^\s+workspace:\s*(\S+)/m.exec(project)?.[1] ?? 'workspace/hotel-booking-app';
const product = resolve(ROOT, workspacePath);
const archived = join(dirname(product), `${run}-${basename(product)}`);
const worktrees = join(dirname(product), WORKTREES_DIR, basename(product));
const archivedWorktrees = join(dirname(product), WORKTREES_DIR, basename(archived));
const show = path => relative(ROOT, path);

if (!existsSync(product)) fail(`${show(product)} does not exist: nothing to put aside.`);
if (existsSync(archived)) fail(`${show(archived)} already exists: choose another run name.`);

renameSync(product, archived);
console.log(`${show(product)} → ${show(archived)}`);
if (existsSync(worktrees)) {
  renameSync(worktrees, archivedWorktrees);
  console.log(`${show(worktrees)} → ${show(archivedWorktrees)}`);
  // Each worktree and the repository name each other by absolute path: both ends moved.
  const moved = readdirSync(archivedWorktrees)
    .map(name => join(archivedWorktrees, name))
    .filter(path => existsSync(join(path, '.git')));
  if (moved.length) {
    execFileSync('git', ['-C', archived, 'worktree', 'repair', ...moved], { stdio: 'inherit' });
    console.log(`repaired the links of ${moved.length} task worktree(s)`);
  }
}
console.log(`\nNext: npm run workspace:init -- --github   (a fresh ${show(product)})`);
