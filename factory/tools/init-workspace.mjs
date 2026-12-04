#!/usr/bin/env node
// Creates the product repository the real agents work in (project.yaml →
// repository.workspace): an empty app made of the stack skeletons
// — frontend/ (angular22-primeng-tailwind), backend/ (fastify-postgres), qa/
// (qa-playwright) — without any feature of the reference sandboxes, plus empty
// docs/ and contracts/ for the analyst and the architect. One git commit marks
// the starting revision of every run (thesis 3.2, 3.8.1: same initial state).
//
//   node tools/init-workspace.mjs                       # create and install dependencies
//   node tools/init-workspace.mjs --no-install          # create only
//   node tools/init-workspace.mjs --github [name]       # also a private GitHub repository (gh CLI):
//                                                       # task branches become pull requests
//
// Brand assets of the product owner (factory/projects/<id>/assets/: logo, favicon,
// photos) are copied to frontend/public/brand/ before the first commit.
import { execFileSync, execSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ensureNode } from './node-runtime.mjs';
import { buildProductVariables } from './product-seed.mjs';
import { quoteShellPath } from './shell-path.mjs';
import { writeTemplateIcons } from './template-icons.mjs';

// npm ci, the skeleton check and ng lint run on the Node the stacks need (run-3, case 8).
ensureNode('init-workspace');

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({
  options: { 'no-install': { type: 'boolean', default: false }, github: { type: 'string' } },
  allowPositionals: true,
  strict: false,
});
const install = !values['no-install'];
// `--github` alone uses the repository's folder name.
const github = process.argv.includes('--github')
  ? typeof values.github === 'string' && values.github
    ? values.github
    : true
  : null;

const project = readFileSync(join(ROOT, 'factory/projects/hotel-booking/project.yaml'), 'utf8');
const workspacePath = /^\s+workspace:\s*(\S+)/m.exec(project)?.[1] ?? 'workspace/hotel-booking-app';
const TARGET = resolve(ROOT, workspacePath);
if (existsSync(TARGET)) {
  console.error(
    `${relative(ROOT, TARGET)} already exists. Rename or remove it to start from a fresh skeleton.`
  );
  process.exit(1);
}
// The task worktrees of the previous run live beside the workspace, not in it (run-9: they were
// left behind, and the first task reopened the old run's copy with a git that no longer existed).
const OLD_WORKTREES = join(dirname(TARGET), '.worktrees', basename(TARGET));
if (existsSync(OLD_WORKTREES)) {
  console.error(
    `${relative(ROOT, OLD_WORKTREES)} holds the task copies of the previous run. Rename it with the old workspace (e.g. run-N-${basename(TARGET)}) first.`
  );
  process.exit(1);
}

// Instructions written for people and for Claude Code in the sandboxes (CLAUDE.md, AGENTS.md, .claude/)
// are not part of the product: the agents' knowledge comes only from the Context Builder (thesis 2.3.2).
const ALWAYS_SKIPPED = new Set([
  'node_modules',
  'dist',
  '.angular',
  'coverage',
  'reports',
  'test-results',
  'playwright-report',
  '.env',
  'CLAUDE.md',
  'AGENTS.md',
  '.claude',
  '.DS_Store',
]);

/** Copies a sandbox into the workspace without build output and without the paths of its features. */
function copyLayer(from, to, skipped) {
  const source = join(ROOT, from);
  cpSync(source, join(TARGET, to), {
    recursive: true,
    filter: path => {
      const rel = relative(source, path).split(sep).join('/');
      if (rel === '') return true;
      if (rel.split('/').some(part => ALWAYS_SKIPPED.has(part))) return false;
      return !skipped.some(s => rel === s || rel.startsWith(`${s}/`));
    },
  });
}

const write = (rel, text) => {
  mkdirSync(dirname(join(TARGET, rel)), { recursive: true });
  writeFileSync(join(TARGET, rel), text);
};
const edit = (rel, change) => write(rel, change(readFileSync(join(TARGET, rel), 'utf8')));
/**
 * Package scripts of the sandboxes reach the factory through ../factory; in the
 * workspace it lives elsewhere. The absolute path is quoted: it may contain spaces.
 */
const factoryPaths = rel =>
  edit(rel, text => {
    const pkg = JSON.parse(text);
    for (const [name, script] of Object.entries(pkg.scripts ?? {}))
      pkg.scripts[name] = script.replace(
        /(?:\.\.\/)+factory\/(\S+)/g,
        (_, rest) => `"${ROOT.split(sep).join('/')}/factory/${rest}"`
      );
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

// --- frontend: the app shell, no feature ---------------------------------------------------
copyLayer('sandbox', 'frontend', ['fixtures', 'src/app/feature', 'src/app/shared']);
write(
  'frontend/src/app/app.routes.ts',
  `import { Routes } from '@angular/router';

/** Routes of the product; each routed page adds itself here (FE-ROUTE-01). */
export const routes: Routes = [];
`
);
// The sandbox enum holds the routes of its example features; a product starts with home only (case 8).
write(
  'frontend/src/app/core/routing/app-route.enum.ts',
  `/** Route paths of the app; every link and redirect uses these (FE-ROUTE-02, FE-CQ-01). */
export enum AppRoute {
  Home = '',
}
`
);
factoryPaths('frontend/package.json');
// The sandbox's placeholder prefix becomes the project's (project.yaml → frontend.prefix): lint enforces it.
const prefix = /^frontend:[\s\S]*?^\s+prefix:\s*([a-z][a-z0-9]*)/m.exec(project)?.[1] ?? 'app';
edit('frontend/eslint.config.js', text =>
  text.replace(/const PREFIX = '[a-z0-9]+'/, `const PREFIX = '${prefix}'`)
);
edit('frontend/angular.json', text =>
  text.replace(/"prefix": "[a-z0-9]+"/g, `"prefix": "${prefix}"`)
);
for (const rel of ['frontend/src/app/app.ts', 'frontend/src/index.html'])
  if (existsSync(join(TARGET, rel))) edit(rel, text => text.replace(/\bacme-/g, `${prefix}-`));
const grep = (word, dir) => {
  try {
    return execFileSync(
      'grep',
      [
        '-rlw',
        word,
        '--include=*.ts',
        '--include=*.html',
        '--include=*.js',
        '--include=*.json',
        '--exclude-dir=node_modules',
        // The Factory's generated config carries the sandbox's prefix until it is generated for the
        // product below (product.variables.yaml → identity.prefix).
        '--exclude=product.config.ts',
        dir,
      ],
      { encoding: 'utf8' }
    ).trim();
  } catch {
    return ''; // grep exits 1 when nothing matches
  }
};
const leftovers = grep('acme', join(TARGET, 'frontend'));
if (leftovers) {
  console.error(
    `The placeholder prefix "acme" is still in:\n${leftovers}\nReplace it with "${prefix}" (project.yaml → frontend.prefix).`
  );
  process.exit(1);
}

// --- backend: the core of the stack, no feature, no migration ---------------------------------
copyLayer('sandbox-backend', 'backend', [
  'src/features',
  'migrations',
  'test/features',
  'test/core/stays.test.ts',
  'src/core/stays.ts',
  'src/core/stay-schema.ts',
]);
write('backend/migrations/.gitkeep', '');
edit('backend/src/app.ts', text =>
  text
    .replace(/^import \{ \w+Routes \} from '\.\/features\/.*\n/gm, '')
    .replace(/\n  await app\.register\(\w+Routes\);/g, '')
    .replace(
      '  await app.register(cors, { origin: config.corsOrigin });\n',
      '  await app.register(cors, { origin: config.corsOrigin });\n\n  // Feature routes are registered here, one plugin per feature (BE-STRUCT-01).\n'
    )
    .replace(/\n{3,}/g, '\n\n')
);
write(
  'backend/src/core/db-schema.ts',
  `// Table types of the whole database (BE-DATA-01). Changed together with a migration (BE-MIG-01).
// No table yet: each migration adds its table interface here.
export type Database = Record<string, never>;
`
);
edit('backend/test/support/app.ts', text =>
  text.replace(/\n+export async function freeRoom[\s\S]*$/, '\n')
);
// Its own docker compose project: two product repositories (an earlier run kept beside a new one)
// have folders with the same name and would otherwise share one database container.
edit('backend/docker-compose.yml', text =>
  /^name:/m.test(text)
    ? text
    : text.replace(
        /^services:/m,
        `name: ${basename(TARGET)
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')}\n\nservices:`
      )
);
factoryPaths('backend/package.json');
// The release: one host, the API under /api behind the web server with its headers (DEF-SEC-08).
copyLayer('sandbox-deploy', 'deploy', []);

// --- qa: the runner and its conventions, no test --------------------------------------------
copyLayer('sandbox-qa', 'qa', ['api', 'e2e', 'support']);
factoryPaths('qa/package.json');

// --- what the analyst, the architect and the designer write ----------------------------------------
for (const dir of ['docs/product', 'docs/architecture', 'docs/brand', 'docs/design', 'contracts'])
  write(`${dir}/.gitkeep`, '');

// --- runtime of the designer's clickable prototype (the Factory's files; agents never edit them) --
// Mockups draw their <ht-*> components and icons with it, and the designer exports the icons the
// mockups name into the brand's folder with it (factory/core/design/prototype/). Its tests stay here.
cpSync(
  join(ROOT, 'factory/core/design/prototype'),
  join(TARGET, 'frontend/public/mockups/_factory'),
  {
    recursive: true,
    filter: source => !source.endsWith('.test.mjs'),
  }
);
// The icons the stack's templates draw are in the brand's folder from the start (FE-UI-07): the
// designer's export adds what the mockups name, and an icon it draws itself replaces one of these.
const templateIcons = writeTemplateIcons({
  skillsDir: join(ROOT, 'factory/stacks/angular22-primeng-tailwind/skills'),
  iconsDir: join(TARGET, 'frontend/public/brand/icons'),
  set: JSON.parse(
    readFileSync(join(ROOT, 'factory/core/design/prototype/primeicons.json'), 'utf8')
  ),
});
console.log(`template icons in public/brand/icons/: ${templateIcons.written.join(', ') || '—'}`);

// --- the product's own variables and the files generated from them ------------------------------
// One home per value (global → domain → product): the code reads them only from the generated
// configs and the theme's token block (apps/orchestrator/src/variables); the gates fill in the rest.
/** A value of project.yaml; none is invented. */
function readProjectValue(key) {
  const value = new RegExp(`^\\s+${key}:\\s*([^#\\n]+?)\\s*(?:#.*)?$`, 'm').exec(project)?.[1];
  if (value) return value;
  console.error(`project.yaml names no ${key}.`);
  process.exit(1);
}
// The product's start values (its name, locale, currency, look, domain overrides) are the project's seed
// (factory/projects/<id>/product.variables.yaml), their one home; the skeleton reads
// PRODUCT_CONFIG.identity.name (the API's title), so a seed without identity stops here.
try {
  write(
    'product.variables.yaml',
    buildProductVariables(join(ROOT, 'factory/projects/hotel-booking'), readProjectValue('prefix'))
  );
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
execFileSync(
  process.execPath,
  [
    '--experimental-transform-types',
    join(ROOT, 'apps/orchestrator/src/variables/generate.ts'),
    '--root',
    TARGET,
    '--domain',
    readProjectValue('id'),
  ],
  { stdio: 'inherit' }
);

// --- brand assets of the product owner (Project layer) -----------------------------------------
const assets = join(ROOT, 'factory/projects/hotel-booking/assets');
const ASSET = /\.(svg|png|ico|jpe?g|webp)$/i;
const provided = existsSync(assets) ? readdirSync(assets).filter(name => ASSET.test(name)) : [];
mkdirSync(join(TARGET, 'frontend/public/brand'), { recursive: true });
for (const name of provided)
  copyFileSync(join(assets, name), join(TARGET, 'frontend/public/brand', name));
if (!provided.length) write('frontend/public/brand/.gitkeep', '');

// --- sample content (hotel photos for contract mocks and seeds; not brand) ---------------------
const samples = join(ROOT, 'factory/projects/hotel-booking/samples');
if (existsSync(samples))
  cpSync(samples, join(TARGET, 'frontend/public/samples'), {
    recursive: true,
    filter: source => !source.endsWith('README.md'),
  });

write(
  '.gitignore',
  `node_modules
dist/
.angular/
coverage/
reports/
test-results/
playwright-report/
.env
**/src/environments/primeui-license.ts
`
);
write(
  'README.md',
  `# Product repository of the AI Software Factory

The product's name, like every other value of the product, lives only in \`product.variables.yaml\` (\`identity.name\`): this file never spells it.

Created by \`tools/init-workspace.mjs\` from the stack skeletons, without features. The Factory's agents build the product here:

| Path | Who writes it |
| --- | --- |
| \`docs/product/\` | product-analyst (specification, backlog) |
| \`docs/architecture/\`, \`contracts/openapi.yaml\` | solution-architect |
| \`frontend/\` | frontend-agent (Angular 22, PrimeNG, Tailwind) |
| \`backend/\` | backend-agent (Fastify, Kysely, PostgreSQL) |
| \`qa/\` | qa-agent (Playwright API and browser tests) |

The first commit is the starting revision of every run; each run records its revision and diff.
`
);

// --- dependencies, then one commit: the starting state of every experiment run -----------------
// Installing first puts the lock files into that commit, so no run reports them as its own change.
const run = (cwd, cmd, ...args) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
if (install)
  for (const [layer, extra] of [
    ['frontend', []],
    ['backend', []],
    ['qa', [['npx', 'playwright', 'install', 'chromium']]],
  ]) {
    const dir = join(TARGET, layer);
    // `npm ci` needs a lock file; a sandbox that was never installed has none yet.
    const cmd = existsSync(join(dir, 'package-lock.json')) ? ['npm', 'ci'] : ['npm', 'install'];
    for (const [c, ...args] of [cmd, ...extra]) {
      console.log(`\n${layer}: ${c} ${args.join(' ')}`);
      run(dir, c, ...args);
    }
  }
run(TARGET, 'git', 'init', '-q', '-b', 'main');
run(TARGET, 'git', 'add', '.');
run(
  TARGET,
  'git',
  '-c',
  'user.name=AI Software Factory',
  '-c',
  'user.email=factory@localhost',
  'commit',
  '-q',
  '-m',
  'Skeleton of the stacks, no features'
);
console.log(
  `\nCreated ${relative(ROOT, TARGET)} (git: one commit${provided.length ? `; brand assets: ${provided.join(', ')}` : ''}).`
);

// --- the skeleton passes its own gates -------------------------------------------------------------
// A task must never start on lint or format errors it did not make (run-2: B-01 spent its first run
// fixing skeleton files). Runs the stack commands the gates use on every layer of the fresh skeleton.
function stackCommands(id) {
  const text = readFileSync(join(ROOT, 'factory/stacks', id, 'stack.yaml'), 'utf8');
  const block = /^commands:.*\n((?:[ \t]+.*\n?)*)/m.exec(text)?.[1] ?? '';
  const commands = {};
  for (const m of block.matchAll(/^[ \t]+(\w+):[ \t]*(.+?)(?:[ \t]+#.*)?$/gm))
    commands[m[1]] = m[2].replaceAll('${factory.root}', quoteShellPath(ROOT));
  return commands;
}
let skeletonFailed = false;
if (install) {
  const profiles = /^stackProfiles:\n((?:[ \t]+.*\n?)*)/m.exec(project)?.[1] ?? '';
  console.log('\nSkeleton check (the gates every first task of a layer starts from):');
  for (const [, layer, id] of profiles.matchAll(/^[ \t]+(\w+):[ \t]*([\w-]+)/gm)) {
    const commands = stackCommands(id);
    for (const gate of ['lint', 'formatCheck', 'typecheck', 'checkConventions']) {
      const command = commands[gate];
      if (!command || command.includes('${')) continue;
      try {
        execSync(command, { cwd: join(TARGET, layer), stdio: 'pipe', timeout: 300_000 });
        console.log(`  ✓ ${layer} ${gate}`);
      } catch (error) {
        skeletonFailed = true;
        const out = `${error.stdout ?? ''}${error.stderr ?? ''}`
          .trim()
          .split('\n')
          .slice(-12)
          .join('\n    ');
        console.error(`  ✗ ${layer} ${gate}: ${command}\n    ${out}`);
      }
    }
  }
  if (skeletonFailed) {
    console.error(
      '\nThe skeleton fails its own gates: the first task of that layer would fail on code it did not write.'
    );
    console.error(
      'Fix the sandbox (sandbox*/ or tools/init-workspace.mjs), rename this workspace and create it again.'
    );
    process.exitCode = 1;
  }
}

// --- a private GitHub repository: task branches become pull requests ------------------------------
if (github) {
  const name = github === true ? relative(dirname(TARGET), TARGET) : github;
  console.log(`\nGitHub: gh repo create ${name} --private --source . --remote origin --push`);
  try {
    run(
      TARGET,
      'gh',
      'repo',
      'create',
      name,
      '--private',
      '--source',
      '.',
      '--remote',
      'origin',
      '--push'
    );
  } catch {
    console.error(
      'Could not create the GitHub repository. Sign in with `gh auth login` and run, inside the workspace:'
    );
    console.error(`  gh repo create ${name} --private --source . --remote origin --push`);
  }
}

console.log(`
Next:
  1. cp ${workspacePath}/backend/.env.example ${workspacePath}/backend/.env
  2. Start its database (stop the sandbox one first: both use port 5432):
       cd ${workspacePath}/backend && npm run db:up
  3. Optional: put a logo, a favicon or photos into factory/projects/hotel-booking/assets/ before this
     script, or upload them in the console (Product preview → Brand assets) before pressing Start.
  4. Run the Factory with real agents (apps/orchestrator):
       FACTORY_PROVIDER=api ANTHROPIC_API_KEY=… npm start          # pay per token
       FACTORY_PROVIDER=subscription npm start                       # Claude Code login
`);
