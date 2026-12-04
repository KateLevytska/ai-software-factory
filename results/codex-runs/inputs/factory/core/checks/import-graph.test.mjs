// The import graph on small trees: every way to name a module, aliases with extends, barrels and
// cycles; each check has a near miss that must pass (run-3 review, case 71).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import {
  ImportKind,
  buildImportGraph,
  createModuleResolver,
  findImportCycles,
  listReachedFiles,
  readImports,
  readPathAliases,
  readProjectAliases,
} from './import-graph.mjs';

function createTree(files) {
  const root = mkdtempSync(join(tmpdir(), 'import-graph-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test('readImports: static, type-only, side-effect, re-export and dynamic imports with their lines', () => {
  const source = [
    "import { a } from './a';",
    "import type { B } from './b';",
    "import { type C, type D } from './cd';",
    "import e, { type E } from './e';",
    "import './polyfills';",
    "export * from './f';",
    "export { g } from './g';",
    'export function readFrom(value) { return value; }',
    "const page = () => import('./page');",
    "// import { h } from './commented';",
    'const text = \'import { i } from "./in-a-string"\';',
  ].join('\n');
  assert.deepEqual(
    readImports(source).map(entry => [entry.spec, entry.line, entry.kind, entry.typeOnly]),
    [
      ['./a', 1, ImportKind.Static, false],
      ['./b', 2, ImportKind.Static, true],
      ['./cd', 3, ImportKind.Static, true],
      ['./e', 4, ImportKind.Static, false],
      ['./polyfills', 5, ImportKind.Static, false],
      ['./f', 6, ImportKind.Reexport, false],
      ['./g', 7, ImportKind.Reexport, false],
      ['./page', 9, ImportKind.Dynamic, false],
    ]
  );
});

test('readImports: a multi-line import keeps the line it starts on; a function named from… is no import', () => {
  const source = "export const fromDate = 1;\nimport {\n  a,\n  b,\n} from './ab';\n";
  assert.deepEqual(
    readImports(source).map(entry => [entry.spec, entry.line]),
    [['./ab', 2]]
  );
});

test('aliases: tsconfig paths with comments, trailing commas, baseUrl and a relative extends', () => {
  const root = createTree({
    'tsconfig.base.json':
      '{ // shared\n "compilerOptions": { "baseUrl": "./src", "paths": { "@lib/*": ["lib/*"], "@env": ["env/current.ts"], }, }, }',
    'tsconfig.json': '{ "extends": "./tsconfig.base.json", "compilerOptions": { "strict": true } }',
    'src/lib/dates/index.ts': 'export const today = 1;\n',
    'src/env/current.ts': 'export const env = 1;\n',
    'src/app/main.ts':
      "import { today } from '@lib/dates';\nimport { env } from '@env';\nimport { x } from 'some-package';\n",
  });
  try {
    const aliases = readPathAliases(join(root, 'tsconfig.json'));
    const resolveModule = createModuleResolver({ aliases });
    const main = join(root, 'src/app/main.ts');
    assert.equal(resolveModule(main, '@lib/dates'), join(root, 'src/lib/dates/index.ts'));
    assert.equal(resolveModule(main, '@env'), join(root, 'src/env/current.ts'));
    assert.equal(resolveModule(main, 'some-package'), null, 'a package is not a file of the tree');
    assert.equal(
      resolveModule(main, '../lib/dates/index.js'),
      join(root, 'src/lib/dates/index.ts')
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('aliases: without paths in tsconfig the stack defaults apply; declared paths win', () => {
  const root = createTree({ 'tsconfig.json': '{ "compilerOptions": {} }' });
  try {
    const defaults = { '@core/*': ['./src/app/core/*'] };
    assert.deepEqual(
      readProjectAliases(root, defaults).map(alias => [alias.prefix, alias.targets]),
      [['@core/', [join(root, 'src/app/core/*')]]]
    );
    writeFileSync(
      join(root, 'tsconfig.json'),
      '{ "compilerOptions": { "paths": { "~/*": ["./src/*"] } } }'
    );
    assert.deepEqual(
      readProjectAliases(root, defaults).map(alias => alias.prefix),
      ['~/']
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('barrels: an import reaches what the barrel re-exports, transitively; plain imports of the barrel do not count', () => {
  const root = createTree({
    'shared/index.ts': "export * from './ui';\nimport { log } from './log';\n",
    'shared/ui/index.ts': "export { Card } from '../../feature/search/card';\n",
    'shared/log.ts': 'export const log = 1;\n',
    'feature/search/card.ts': 'export const Card = 1;\n',
  });
  try {
    const sources = [
      'shared/index.ts',
      'shared/ui/index.ts',
      'shared/log.ts',
      'feature/search/card.ts',
    ];
    const graph = buildResolvedGraph(root, sources);
    assert.deepEqual(
      listReachedFiles(graph, join(root, 'shared/index.ts')).map(file => relative(root, file)),
      ['shared/index.ts', 'shared/ui/index.ts', 'feature/search/card.ts']
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('cycles: files that load each other are one cycle, shortest path, from the first file; type-only and lazy imports break none', () => {
  const root = createTree({
    'a.ts': "import { b } from './b';\nexport const a = b;\n",
    'b.ts': "import { c } from './c';\nexport const b = c;\n",
    'c.ts': "import { a } from './a';\nexport const c = 1;\n",
    'self.ts': "import { self } from './self';\nexport const value = self;\n",
    'model.ts': "import type { Store } from './store';\nexport interface Model { store: Store }\n",
    'store.ts': "import { type Model } from './model';\nexport interface Store { model: Model }\n",
    'routes.ts':
      "import { shell } from './shell';\nexport const routes = () => import('./page');\n",
    'page.ts': "import { routes } from './routes';\nexport const page = routes;\n",
    'shell.ts': 'export const shell = 1;\n',
  });
  try {
    const sources = [
      'a.ts',
      'b.ts',
      'c.ts',
      'self.ts',
      'model.ts',
      'store.ts',
      'routes.ts',
      'page.ts',
      'shell.ts',
    ];
    const graph = buildResolvedGraph(root, sources);
    const cycles = findImportCycles(graph).map(cycle =>
      cycle.map(step => `${relative(root, step.file)}:${step.entry.line}`)
    );
    assert.deepEqual(cycles, [['a.ts:1', 'b.ts:1', 'c.ts:1'], ['self.ts:1']]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function buildResolvedGraph(root, sources) {
  return buildImportGraph({
    files: sources.map(path => join(root, path)),
    read: file => readFileSync(file, 'utf8'),
    resolveModule: createModuleResolver(),
  });
}
