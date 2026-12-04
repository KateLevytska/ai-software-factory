#!/usr/bin/env node
// The stack sandboxes' generated files (PRODUCT_CONFIG, RuleId, the theme block of styles.css, the
// mockups' product-values.json, the page's language and locale data) from one seed, tools/sandbox-seed,
// the way init-workspace generates a product's: a product repository whose layers are the sandboxes,
// its product.variables.yaml built by product-seed.mjs, then generate.ts. So the three skeletons agree.
//
//   node tools/generate-sandboxes.mjs [--check]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProductVariables } from './product-seed.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The sandboxes' seed and their placeholder selector prefix (sandbox/angular.json → prefix). */
export const SANDBOX_SEED = join(ROOT, 'tools/sandbox-seed');
export const SANDBOX_PREFIX = 'acme';
const DOMAIN = 'booking';
/** Each layer of the product repository and the sandbox it is. */
const LAYERS = { frontend: 'sandbox', backend: 'sandbox-backend', qa: 'sandbox-qa' };

/** A product repository whose layers are the given folders, with the sandboxes' product.variables.yaml. */
export function createSandboxRepository(layers) {
  const repo = mkdtempSync(join(tmpdir(), 'factory-sandboxes-'));
  for (const [layer, folder] of Object.entries(layers))
    symlinkSync(folder, join(repo, layer), 'dir');
  writeFileSync(
    join(repo, 'product.variables.yaml'),
    buildProductVariables(SANDBOX_SEED, SANDBOX_PREFIX)
  );
  return repo;
}

/** generate.ts on a product repository: the files it wrote (or, with check, those that drift). */
export function runGenerate(repo, check = false) {
  return execFileSync(
    process.execPath,
    [
      '--experimental-transform-types',
      join(ROOT, 'apps/orchestrator/src/variables/generate.ts'),
      '--root',
      repo,
      '--domain',
      DOMAIN,
      ...(check ? ['--check'] : []),
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const layers = Object.fromEntries(
    Object.entries(LAYERS).map(([layer, sandbox]) => [layer, join(ROOT, sandbox)])
  );
  const repo = createSandboxRepository(layers);
  try {
    process.stdout.write(runGenerate(repo, process.argv.includes('--check')));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}
