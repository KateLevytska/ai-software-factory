#!/usr/bin/env node
// Builds the start state of mode A: empty framework projects with the same dependency set and lock
// files as the Factory's skeleton, plus the owner's inputs — and nothing of the Factory's knowledge D.
// Files are chosen by a fixed list (experiment protocol, section 2), never by hand.
//
//   node tools/prepare-a.mjs --skeleton <C workspace repo> --inputs <shared inputs dir> --brief <brief.md> --product <new dir> --out <run dir>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    skeleton: { type: 'string' },
    inputs: { type: 'string' },
    brief: { type: 'string' },
    product: { type: 'string' },
    out: { type: 'string' },
    'backend-port': { type: 'string', default: '3000' },
    'frontend-port': { type: 'string', default: '4200' },
    'db-port': { type: 'string', default: '5432' },
  },
});
const SKELETON = resolve(values.skeleton);
const INPUTS = resolve(values.inputs);
const BRIEF = resolve(values.brief);
const PRODUCT = resolve(values.product);
const OUT = resolve(values.out);
const PORTS = { backend: values['backend-port'], frontend: values['frontend-port'], db: values['db-port'] };
// The skeleton's own ports, replaced so a mode can run beside the Factory on the same Mac.
const SKELETON_PORTS = { backend: '3000', frontend: '4200', db: '5432' };

// Framework and environment files only: configuration of the tools, dependency set, database.
const FRAMEWORK_FILES = [
  '.gitignore',
  'frontend/.editorconfig',
  'frontend/.gitignore',
  'frontend/.postcssrc.json',
  'frontend/angular.json',
  'frontend/package.json',
  'frontend/package-lock.json',
  'frontend/tsconfig.json',
  'frontend/tsconfig.app.json',
  'frontend/tsconfig.spec.json',
  'frontend/public/favicon.ico',
  'backend/.gitignore',
  'backend/.env.example',
  'backend/docker-compose.yml',
  'backend/docker/init.sql',
  'backend/package.json',
  'backend/package-lock.json',
  'backend/tsconfig.json',
  'qa/.gitignore',
  'qa/package.json',
  'qa/package-lock.json',
];
// The owner's files: brand photos and sample photos of the cards. The owner has no logo or favicon
// (decision sheet): every mode creates its own, so the skeleton's are left out.
const OWNER_FOLDERS = ['frontend/public/brand', 'frontend/public/samples'];
const GENERATED_BRAND_FILE = /\/(logo|favicon)\.[^/]+$/;
// npm scripts of the framework CLIs; scripts that call the Factory or its skeleton's files are dropped.
const KEPT_SCRIPTS = {
  frontend: ['ng', 'start', 'build', 'watch', 'test', 'test:ci', 'lint', 'format', 'format:check'],
  backend: ['db:up', 'start', 'dev', 'test', 'test:ci', 'lint', 'typecheck', 'format', 'format:check'],
  qa: ['lint', 'format', 'format:check'],
};
// What `ng new` would leave so that angular.json resolves: an empty app, no product code.
const BOOTSTRAP = {
  'frontend/src/index.html':
    '<!doctype html>\n<html lang="uk">\n  <head>\n    <meta charset="utf-8" />\n    <title>App</title>\n    <base href="/" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <link rel="icon" type="image/x-icon" href="favicon.ico" />\n  </head>\n  <body>\n    <app-root></app-root>\n  </body>\n</html>\n',
  'frontend/src/main.ts':
    "import { bootstrapApplication } from '@angular/platform-browser';\nimport { App } from './app/app';\n\nbootstrapApplication(App).catch((error) => console.error(error));\n",
  'frontend/src/app/app.ts':
    "import { Component } from '@angular/core';\n\n@Component({ selector: 'app-root', template: '' })\nexport class App {}\n",
  'frontend/src/styles.css': "@import 'tailwindcss';\n@plugin 'tailwindcss-primeui';\n",
  'frontend/src/environments/environment.ts': 'export const environment = { production: false };\n',
  'frontend/src/environments/environment.prod.ts': 'export const environment = { production: true };\n',
};

const git = (args, encoding = 'utf8') => execFileSync('git', ['-C', SKELETON, ...args], { encoding, maxBuffer: 1 << 28 });
const ROOT_COMMIT = git(['rev-list', '--max-parents=0', 'HEAD']).trim().split('\n').at(-1);

function write(path, content) {
  mkdirSync(dirname(join(PRODUCT, path)), { recursive: true });
  writeFileSync(join(PRODUCT, path), content);
}

function copyFromSkeleton(path) {
  write(path, git(['show', `${ROOT_COMMIT}:${path}`], 'buffer'));
}

function keepFrameworkScripts(root) {
  const file = `${root}/package.json`;
  const manifest = JSON.parse(readFileSync(join(PRODUCT, file), 'utf8'));
  const kept = Object.fromEntries(
    Object.entries(manifest.scripts ?? {}).filter(([name]) => KEPT_SCRIPTS[root].includes(name))
  );
  manifest.scripts = kept;
  delete manifest.description;
  write(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

function writeSettings() {
  const protectedFiles = ['frontend', 'backend', 'qa'].map((root) => `${root}/package-lock.json`).concat(['docs/owner/**']);
  const settings = {
    permissions: {
      allow: ['Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'TodoWrite'],
      deny: [
        'Task',
        'Agent',
        'WebFetch',
        'WebSearch',
        'Bash(npm install:*)',
        'Bash(npm i :*)',
        'Bash(npm add:*)',
        'Bash(yarn add:*)',
        'Bash(pnpm add:*)',
        'Bash(curl:*)',
        'Bash(wget:*)',
        'Bash(git push:*)',
        ...protectedFiles.flatMap((path) => [`Edit(${path})`, `Write(${path})`]),
      ],
    },
  };
  write('.claude/settings.json', `${JSON.stringify(settings, null, 2)}\n`);
}

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}


function usePorts() {
  const compose = join(PRODUCT, 'backend/docker-compose.yml');
  writeFileSync(compose, readFileSync(compose, 'utf8').replace(`'${SKELETON_PORTS.db}:5432'`, `'${PORTS.db}:5432'`));
  const env = join(PRODUCT, 'backend/.env.example');
  // Only the environment's own keys: the skeleton's others (test routes, one zone for all hotels) are the Factory's choices.
  const ENVIRONMENT_KEYS = /^(#|DATABASE_URL=|TEST_DATABASE_URL=|PORT=|CORS_ORIGIN=)/;
  writeFileSync(
    env,
    readFileSync(env, 'utf8')
      .split('\n')
      .filter((line) => line === '' || ENVIRONMENT_KEYS.test(line))
      .join('\n')
      .replaceAll(`localhost:${SKELETON_PORTS.db}/`, `localhost:${PORTS.db}/`)
      .replace(`PORT=${SKELETON_PORTS.backend}`, `PORT=${PORTS.backend}`)
      .replace(`localhost:${SKELETON_PORTS.frontend}`, `localhost:${PORTS.frontend}`)
  );
  const angularFile = join(PRODUCT, 'frontend/angular.json');
  const angular = JSON.parse(readFileSync(angularFile, 'utf8'));
  for (const project of Object.values(angular.projects)) {
    const serve = project.architect?.serve;
    if (serve) serve.options = { ...(serve.options ?? {}), port: Number(PORTS.frontend) };
  }
  writeFileSync(angularFile, `${JSON.stringify(angular, null, 2)}\n`);
  write(
    'docs/owner/environment.md',
    `# Environment\n\nThe addresses this repository runs on (set by the environment, not by the product owner).\n\n| What | Address |\n| --- | --- |\n| Backend API | \`http://localhost:${PORTS.backend}\` (\`PORT\` in \`backend/.env\`) |\n| Frontend | \`http://localhost:${PORTS.frontend}\` (\`ng serve\` port in \`frontend/angular.json\`) |\n| PostgreSQL | \`localhost:${PORTS.db}\` (Docker, \`backend/docker-compose.yml\`; URLs in \`backend/.env\`) |\n\nTests and tools read \`API_URL\` and \`BASE_URL\` from the environment; both are set to the addresses above.\n`
  );
}

if (existsSync(PRODUCT)) throw new Error(`${PRODUCT} already exists`);
FRAMEWORK_FILES.forEach(copyFromSkeleton);
for (const folder of OWNER_FOLDERS) {
  const files = git(['ls-tree', '-r', '--name-only', ROOT_COMMIT, '--', folder]).split('\n').filter(Boolean);
  files.filter((path) => !path.endsWith('README.md') && !GENERATED_BRAND_FILE.test(path)).forEach(copyFromSkeleton);
}
Object.entries(BOOTSTRAP).forEach(([path, content]) => write(path, content));
Object.keys(KEPT_SCRIPTS).forEach(keepFrameworkScripts);
usePorts();
write('docs/owner/brief.md', readFileSync(BRIEF));
for (const name of ['decision-sheet.md', 'stack.md']) write(`docs/owner/${name}`, readFileSync(join(INPUTS, name)));
writeSettings();

const entries = listFiles(PRODUCT).sort().map((file) => ({
  path: relative(PRODUCT, file),
  sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
}));
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'manifest-a.json'), `${JSON.stringify({ skeletonRoot: ROOT_COMMIT, files: entries }, null, 2)}\n`);
process.stdout.write(`prepare-a: ${entries.length} files from skeleton ${ROOT_COMMIT.slice(0, 7)}, no knowledge D\n`);
