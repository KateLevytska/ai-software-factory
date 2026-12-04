#!/usr/bin/env node
// Integration check of the tpl-* skills: copies the sandbox app to a temp dir,
// scaffolds every scenario through the CLI, then runs the stack's quality gates
// (build, lint, tests, convention checks, prettier). Generated code must pass them untouched.
// Usage: node verify-sandbox.mjs [--keep]   (--keep leaves the temp copy for inspection)
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { SCENARIOS } from './scenarios.mjs';
import { createSandboxRepository, runGenerate } from '../../../../tools/generate-sandboxes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const factoryRoot = resolve(here, '../../../..');
const sandbox = join(factoryRoot, 'sandbox');
const cli = join(here, 'cli.mjs');
const keep = process.argv.includes('--keep');

function run(cmd, args, cwd) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const work = mkdtempSync(join(tmpdir(), 'factory-sandbox-'));
cpSync(sandbox, work, {
  recursive: true,
  filter: src => !/\/(node_modules|dist|\.angular|coverage)(\/|$)/.test(src),
});
symlinkSync(join(sandbox, 'node_modules'), join(work, 'node_modules'), 'dir');

let failed = false;
const step = (label, fn) => {
  try {
    const out = fn();
    process.stdout.write(`ok    ${label}\n`);
    return out;
  } catch (error) {
    failed = true;
    process.stdout.write(`FAIL  ${label}\n${error.stdout ?? ''}${error.stderr ?? error.message}\n`);
    return null;
  }
};

// The product's generated files (PRODUCT_CONFIG, the theme block) from the sandboxes' seed, built
// as init-workspace builds a product's (tools/generate-sandboxes.mjs): templates read them, and a
// product always has them (DEF-VAR-01).
const repo = createSandboxRepository({ frontend: work });
step('generate product variables', () => runGenerate(repo));

if (existsSync(join(work, 'fixtures', 'openapi.yaml')))
  step('generate API models', () =>
    run(
      'node',
      [
        join(here, 'api-models.mjs'),
        'fixtures/openapi.yaml',
        '-o',
        'src/app/shared/api/generated/api-models.ts',
      ],
      work
    )
  );

/** Which template created each file (app-relative path → template name). */
const createdBy = new Map();
SCENARIOS.forEach(args => {
  const out = step(`scaffold ${args.join(' ')}`, () => {
    const result = JSON.parse(
      run('node', [cli, ...args, '--prefix', 'acme', '--app', join(work, 'src/app')], work)
    );
    if (result.error) throw new Error(result.error);
    return result;
  });
  for (const file of out?.created ?? []) createdBy.set(file, args[0]);
});

/**
 * Findings the harness itself causes: a scenario's exports wait for a consumer no scenario writes
 * (FE-CQ-15), and one template scaffolded twice, or next to the sandbox's own code made from it,
 * repeats its markup (FE-CQ-16). A copy between two different templates is still a finding.
 */
function isHarnessFinding(finding) {
  if (finding.rule === 'FE-CQ-15') return createdBy.has(finding.file);
  if (finding.rule !== 'FE-CQ-16') return false;
  const other = /repeat (\S+?):\d/.exec(finding.message)?.[1];
  const template = createdBy.get(finding.file);
  const otherTemplate = createdBy.get(other);
  return template === undefined || otherTemplate === undefined || template === otherTemplate;
}

step('ng build', () => run('npx', ['ng', 'build'], work));
step('ng lint', () => run('npx', ['ng', 'lint'], work));
step('ng test', () => run('npx', ['ng', 'test', '--watch=false'], work));
step('convention checks', () => {
  let report = '[]';
  try {
    report = run('node', [join(here, '..', 'checks', 'run.mjs'), 'src/app', '--json'], work);
  } catch (error) {
    report = error.stdout;
  }
  const findings = JSON.parse(report).filter(finding => !isHarnessFinding(finding));
  if (findings.length)
    throw new Error(findings.map(f => `${f.rule}  ${f.file}:${f.line}  ${f.message}`).join('\n'));
});
step('prettier --check', () =>
  run('npx', ['prettier', '--check', 'src/**/*.{ts,html,css,json}'], work)
);

if (keep || failed) process.stdout.write(`\nsandbox copy: ${work}\n`);
else {
  rmSync(work, { recursive: true, force: true });
  rmSync(repo, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
