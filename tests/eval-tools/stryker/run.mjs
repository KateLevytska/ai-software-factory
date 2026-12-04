// Mutation testing of one product's backend with its own test suite, nothing installed into the product.
// usage: node run.mjs <name> <product root> <out dir>   (env: MUTATE = extra glob filter, STRYKER_CONCURRENCY)
import { writeFileSync, mkdirSync, existsSync, readdirSync, symlinkSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const [name, root, out] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url)); const backend = join(root, 'backend');
mkdirSync(out, { recursive: true });
// The sandbox is a copy of backend/ inside the temp dir; tests that read ../product.variables.yaml or ../contracts
// find them through links placed in that temp dir (read-only, the product itself is untouched).
const tmp = join(out, `${name}-tmp`); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
for (const f of readdirSync(root)) if (f !== 'backend' && f !== 'frontend' && !f.startsWith('.')) symlinkSync(join(root, f), join(tmp, f));
// Some suites read sample assets from ../frontend/public (e.g. CAD3 R-13 reads samples/cards/card-1.webp): link only that folder.
if (existsSync(join(root, 'frontend', 'public'))) { mkdirSync(join(tmp, 'frontend')); symlinkSync(join(root, 'frontend', 'public'), join(tmp, 'frontend', 'public')); }
const config = {
  testRunner: 'vitest', plugins: [join(here, 'node_modules/@stryker-mutator/vitest-runner/dist/src/index.js')],
  vitest: existsSync(join(backend, 'vitest.config.ts')) ? { configFile: 'vitest.config.ts', dir: '.' } : { dir: '.' },
  mutate: ['src/**/*.ts', '!src/server.ts', '!src/**/product.config.ts', '!src/**/rule-id.ts', '!src/**/test-support/**', '!src/**/*.d.ts', ...(process.env.MUTATE ? [process.env.MUTATE] : [])],
  coverageAnalysis: 'perTest', concurrency: Number(process.env.STRYKER_CONCURRENCY ?? 1), timeoutMS: 60000, timeoutFactor: 3,
  ignoreStatic: true, disableTypeChecks: true, checkers: [],
  tempDirName: tmp, cleanTempDir: false,
  reporters: ['json', 'progress', 'clear-text'], jsonReporter: { fileName: join(out, `${name}.json`) }, clearTextReporter: { logTests: false, reportMutants: false },
  logLevel: 'info', allowConsoleColors: false,
};
const cfg = join(out, `${name}-stryker.config.json`); writeFileSync(cfg, JSON.stringify(config, null, 1));
const r = spawnSync(process.execPath, ['--experimental-transform-types', join(here, 'node_modules/@stryker-mutator/core/bin/stryker.js'), 'run', cfg], { cwd: backend, stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: '--experimental-transform-types' } });
process.exit(r.status ?? 1);
