#!/usr/bin/env node
// Brings the stack-owned lint configuration of an existing product repository up to date
// with the stack skeletons (sandbox/, sandbox-backend/, sandbox-qa/), e.g. after new
// code-quality rules (run-3, cases 49–53). Agents may not change these files (protectedFiles);
// the Factory does, in main, so every task branch gets them with its next merge of main.
//
// Usage: node tools/sync-stack-config.mjs [--check] [--commit]
//   --check   only report which files differ (exit 1 when any does)
//   --commit  commit the updated files in main ("Factory: stack lint configuration")
// Run it while the Factory is paused, then lint each layer once: findings in old code become
// refactoring tasks of the layer's owner.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const project = readFileSync(join(ROOT, 'factory/projects/hotel-booking/project.yaml'), 'utf8');
const workspace = resolve(
  ROOT,
  /^\s+workspace:\s*(\S+)/m.exec(project)?.[1] ?? 'workspace/hotel-booking-app'
);
const prefix = /^frontend:[\s\S]*?^\s+prefix:\s*([a-z][a-z0-9]*)/m.exec(project)?.[1] ?? 'app';
const check = process.argv.includes('--check');
const commit = process.argv.includes('--commit');

/** Backend scripts that run TypeScript on Node: the runtime flags come from the stack (case 66). */
const NODE_SCRIPTS = ['start', 'dev', 'migrate', 'migrate:check'];

/** The product's package.json with the stack's node scripts; dependencies and the rest stay. */
function mergeScripts(source, current) {
  if (current === null) return null;
  const stack = JSON.parse(source);
  const product = JSON.parse(current);
  for (const name of NODE_SCRIPTS)
    if (stack.scripts?.[name])
      product.scripts = { ...product.scripts, [name]: stack.scripts[name] };
  return `${JSON.stringify(product, null, 2)}\n`;
}

/** Stack-owned files: skeleton source → product path, with the project's substitutions. */
const FILES = [
  { from: 'sandbox/eslint-rules.cjs', to: 'frontend/eslint-rules.cjs', adapt: text => text },
  {
    from: 'sandbox/eslint.config.js',
    to: 'frontend/eslint.config.js',
    adapt: text => text.replace(/const PREFIX = '[a-z0-9]+'/, `const PREFIX = '${prefix}'`),
  },
  { from: 'sandbox-backend/eslint.config.js', to: 'backend/eslint.config.js', adapt: text => text },
  { from: 'sandbox-qa/eslint.config.js', to: 'qa/eslint.config.js', adapt: text => text },
  // Case 66: no erasableSyntaxOnly (enums), and node runs the backend with --experimental-transform-types.
  { from: 'sandbox-backend/tsconfig.json', to: 'backend/tsconfig.json', adapt: text => text },
  { from: 'sandbox-qa/tsconfig.json', to: 'qa/tsconfig.json', adapt: text => text },
  { from: 'sandbox-backend/package.json', to: 'backend/package.json', adapt: mergeScripts },
];

if (!existsSync(workspace)) {
  console.error(`${relative(ROOT, workspace)} does not exist: nothing to update.`);
  process.exit(1);
}

const changed = [];
for (const file of FILES) {
  const target = join(workspace, file.to);
  const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
  const wanted = file.adapt(readFileSync(join(ROOT, file.from), 'utf8'), current);
  if (wanted === null || current === wanted) continue;
  changed.push(file.to);
  if (!check) writeFileSync(target, wanted);
}

if (!changed.length) {
  console.log('stack configuration is up to date');
  process.exit(0);
}
console.log(`${check ? 'differs' : 'updated'}: ${changed.join(', ')}`);
if (check) process.exit(1);
if (commit) {
  execFileSync('git', ['-C', workspace, 'add', '--', ...changed], { stdio: 'inherit' });
  execFileSync(
    'git',
    [
      '-C',
      workspace,
      // The Factory's identity, as the orchestrator commits (worktrees.ts).
      '-c',
      'user.name=AI Software Factory',
      '-c',
      'user.email=factory@localhost',
      'commit',
      '-q',
      '--no-verify',
      '-m',
      'Factory: stack lint configuration',
      '--',
      ...changed,
    ],
    { stdio: 'inherit' }
  );
  console.log('committed in main');
}
