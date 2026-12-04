#!/usr/bin/env node
// Puts the knowledge D of the Factory into a cloned product skeleton for mode A+D.
// D is chosen by folders (experiment protocol, section 2), never by hand, so the run is reproducible.
//
//   node tools/prepare.mjs --factory <ai-software-factory> --product <product repo> --kit <this kit> --out <run dir>
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  rmSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    factory: { type: 'string' },
    product: { type: 'string' },
    kit: { type: 'string' },
    out: { type: 'string' },
    'backend-port': { type: 'string', default: '3000' },
    'frontend-port': { type: 'string', default: '4200' },
    'db-port': { type: 'string', default: '5432' },
  },
});
const FACTORY = resolve(values.factory, 'factory');
const PRODUCT = resolve(values.product);
const KIT = resolve(values.kit);
const OUT = resolve(values.out);
const PORTS = { backend: values['backend-port'], frontend: values['frontend-port'], db: values['db-port'] };
// The skeleton's own ports, replaced so a mode can run beside the Factory and mode A on the same Mac.
const SKELETON_PORTS = { backend: '3000', frontend: '4200', db: '5432' };

const STACKS = ['angular22-primeng-tailwind', 'fastify-postgres', 'qa-playwright'];
const STACK_PARTS = ['stack.yaml', 'conventions', 'checks', 'skills', 'tools', 'scaffold'];
const D_PATHS = [
  'core/defaults',
  'core/design',
  'core/skills',
  'core/checks',
  'domains/booking',
  'projects/hotel-booking/project.yaml',
  'projects/hotel-booking/domain-mapping.md',
  ...STACKS.flatMap((stack) => STACK_PARTS.map((part) => `stacks/${stack}/${part}`)),
];
const SKILL_SOURCES = ['core/skills', 'domains/booking/skills', ...STACKS.map((s) => `stacks/${s}/skills`)];
const SKIPPED = new Set(['node_modules', '.DS_Store']);
const PACKAGE_ROOTS = ['frontend', 'backend', 'qa'];
// `node \"/abs/path/ai-software-factory/factory/stacks/...` inside package.json scripts.
const FACTORY_PATH_IN_SCRIPT = /\\"[^"\\]*\/ai-software-factory\/factory\//g;
const KNOWLEDGE_PATH_IN_SCRIPT = '\\"../.factory/';

// The owner has no logo or favicon (decision sheet): every mode creates its own, so the skeleton's are removed.
const GENERATED_BRAND_FILE = /^(logo|favicon)\./;
const BRAND_DIR = 'frontend/public/brand';

function removeOwnerlessBrandFiles() {
  const dir = join(PRODUCT, BRAND_DIR);
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) if (GENERATED_BRAND_FILE.test(name)) rmSync(join(dir, name));
}

const copyFilter = (source) => !SKIPPED.has(source.split('/').pop());

function copyKnowledge() {
  for (const path of D_PATHS) {
    const source = join(FACTORY, path);
    if (!existsSync(source)) continue;
    cpSync(source, join(PRODUCT, '.factory', path), { recursive: true, filter: copyFilter });
  }
}

function copySkills() {
  const target = join(PRODUCT, '.agents', 'skills');
  const seen = new Map();
  for (const sourceDir of SKILL_SOURCES) {
    const root = join(FACTORY, sourceDir);
    if (!existsSync(root)) continue;
    for (const name of readdirSync(root)) {
      if (!existsSync(join(root, name, 'SKILL.md'))) continue;
      if (seen.has(name)) throw new Error(`skill ${name} in ${sourceDir} and ${seen.get(name)}`);
      seen.set(name, sourceDir);
      cpSync(join(root, name), join(target, name), { recursive: true, filter: copyFilter });
    }
  }
  return seen.size;
}

function copyOwnerInputs() {
  mkdirSync(join(PRODUCT, 'docs', 'owner'), { recursive: true });
  cpSync(join(FACTORY, 'projects/hotel-booking/brief.md'), join(PRODUCT, 'docs/owner/brief.md'));
  cpSync(join(KIT, 'decision-sheet.md'), join(PRODUCT, 'docs/owner/decision-sheet.md'));
  cpSync(join(KIT, 'stack.md'), join(PRODUCT, 'docs/owner/stack.md'));
  writeFileSync(
    join(PRODUCT, 'docs/owner/environment.md'),
    `# Environment\n\nThe addresses this repository runs on (set by the environment, not by the product owner).\n\n| What | Address |\n| --- | --- |\n| Backend API | \`http://localhost:${PORTS.backend}\` (\`PORT\` in \`backend/.env\`) |\n| Frontend | \`http://localhost:${PORTS.frontend}\` (\`ng serve\` port in \`frontend/angular.json\`) |\n| PostgreSQL | \`localhost:${PORTS.db}\` (Docker, \`backend/docker-compose.yml\`; URLs in \`backend/.env\`) |\n\nTests and tools read \`API_URL\` and \`BASE_URL\` from the environment; both are set to the addresses above.\n`
  );
  cpSync(join(KIT, 'AGENTS.md'), join(PRODUCT, 'AGENTS.md'));
}

function pointScriptsToKnowledge() {
  for (const root of PACKAGE_ROOTS) {
    const file = join(PRODUCT, root, 'package.json');
    const text = readFileSync(file, 'utf8');
    writeFileSync(file, text.replace(FACTORY_PATH_IN_SCRIPT, KNOWLEDGE_PATH_IN_SCRIPT));
  }
}


function replaceIn(path, pairs) {
  const file = join(PRODUCT, path);
  if (!existsSync(file)) return;
  let text = readFileSync(file, 'utf8');
  for (const [from, to] of pairs) text = text.replaceAll(from, to);
  writeFileSync(file, text);
}

function usePorts() {
  replaceIn('backend/docker-compose.yml', [[`'${SKELETON_PORTS.db}:5432'`, `'${PORTS.db}:5432'`]]);
  replaceIn('backend/.env.example', [
    [`localhost:${SKELETON_PORTS.db}/`, `localhost:${PORTS.db}/`],
    [`PORT=${SKELETON_PORTS.backend}`, `PORT=${PORTS.backend}`],
    [`localhost:${SKELETON_PORTS.frontend}`, `localhost:${PORTS.frontend}`],
  ]);
  replaceIn('frontend/src/environments/environment.ts', [[`localhost:${SKELETON_PORTS.backend}`, `localhost:${PORTS.backend}`]]);
  const angularFile = join(PRODUCT, 'frontend/angular.json');
  const angular = JSON.parse(readFileSync(angularFile, 'utf8'));
  for (const project of Object.values(angular.projects)) {
    const serve = project.architect?.serve;
    if (serve) serve.options = { ...(serve.options ?? {}), port: Number(PORTS.frontend) };
  }
  writeFileSync(angularFile, `${JSON.stringify(angular, null, 2)}\n`);
}

// Execution permissions are generated outside the product by runtime.mjs.
function writeSettings() {}

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

function writeManifest(skillCount) {
  const files = ['.factory', '.agents', 'AGENTS.md', 'docs/owner'].flatMap((path) => {
    const full = join(PRODUCT, path);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
  const entries = files.sort().map((file) => ({
    path: relative(PRODUCT, file),
    sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
  }));
  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    join(OUT, 'manifest-d.json'),
    `${JSON.stringify({ dPaths: D_PATHS, skills: skillCount, files: entries }, null, 2)}\n`
  );
  return entries.length;
}

removeOwnerlessBrandFiles();
usePorts();
copyKnowledge();
const skillCount = copySkills();
copyOwnerInputs();
pointScriptsToKnowledge();
writeSettings();
const fileCount = writeManifest(skillCount);
process.stdout.write(`prepare: D = ${fileCount} files, ${skillCount} skills\n`);
