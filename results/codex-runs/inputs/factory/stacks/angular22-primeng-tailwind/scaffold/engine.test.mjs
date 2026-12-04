import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { scaffold, expand, placeholders, ScaffoldError } from './engine.mjs';

function stackWith(manifest, files) {
  const root = mkdtempSync(join(tmpdir(), 'stack-'));
  const dir = join(root, 'skills', 'tpl-x', 'templates');
  mkdirSync(join(dir, 'files'), { recursive: true });
  writeFileSync(join(dir, 'template.json'), JSON.stringify(manifest));
  for (const [path, content] of Object.entries(files)) {
    const full = join(dir, 'files', path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

const MANIFEST = {
  variants: { feature: 'feature/__feature__/components/__name__', shared: 'shared/ui/__name__' },
  defaultVariant: 'feature',
  forbiddenNameSuffixes: ['-component'],
  checkReservedClassName: true,
  next: ['Use <__prefix__-__name__ />'],
};
const FILES = {
  '__name__.ts.tpl': "@Component({ selector: '__prefix__-__name__' })\nexport class __Name__ {}\n",
};

test('placeholders derive all name forms', () => {
  const map = placeholders({ name: 'room-card', feature: 'room-search', prefix: 'ht' });
  assert.equal(map.__Name__, 'RoomCard');
  assert.equal(map.__nameCamel__, 'roomCard');
  assert.equal(map.__NAME__, 'ROOM_CARD');
  assert.equal(map.__Feature__, 'RoomSearch');
});

test('expand rejects unknown placeholders', () => {
  assert.throws(() => expand('__nope__', {}, 'f'), ScaffoldError);
});

test('scaffolds into the feature variant and reports next steps', () => {
  const stack = stackWith(MANIFEST, FILES);
  const app = mkdtempSync(join(tmpdir(), 'app-'));
  const result = scaffold(
    'tpl-x',
    { name: 'room-card', feature: 'room-search', prefix: 'ht', appDir: app },
    stack
  );
  assert.deepEqual(result.created, ['feature/room-search/components/room-card/room-card.ts']);
  assert.deepEqual(result.next, ['Use <ht-room-card />']);
  const content = readFileSync(join(app, result.created[0]), 'utf8');
  assert.match(content, /selector: 'ht-room-card'/);
  assert.match(content, /export class RoomCard /);
  rmSync(stack, { recursive: true });
  rmSync(app, { recursive: true });
});

test('shared variant needs no feature', () => {
  const stack = stackWith(MANIFEST, FILES);
  const app = mkdtempSync(join(tmpdir(), 'app-'));
  const result = scaffold(
    'tpl-x',
    { name: 'empty-state', variant: 'shared', prefix: 'ht', appDir: app },
    stack
  );
  assert.deepEqual(result.created, ['shared/ui/empty-state/empty-state.ts']);
  rmSync(stack, { recursive: true });
  rmSync(app, { recursive: true });
});

test('refuses to overwrite and writes nothing', () => {
  const stack = stackWith(MANIFEST, FILES);
  const app = mkdtempSync(join(tmpdir(), 'app-'));
  const opts = { name: 'room-card', feature: 'room-search', prefix: 'ht', appDir: app };
  scaffold('tpl-x', opts, stack);
  assert.throws(() => scaffold('tpl-x', opts, stack), /refusing to overwrite/);
  rmSync(stack, { recursive: true });
  rmSync(app, { recursive: true });
});

test('dry run writes nothing', () => {
  const stack = stackWith(MANIFEST, FILES);
  const app = mkdtempSync(join(tmpdir(), 'app-'));
  const result = scaffold(
    'tpl-x',
    { name: 'room-card', feature: 'f', prefix: 'ht', appDir: app, dryRun: true },
    stack
  );
  assert.equal(existsSync(join(app, result.created[0])), false);
  rmSync(stack, { recursive: true });
  rmSync(app, { recursive: true });
});

test('validates names, suffixes, reserved names, prefix and feature', () => {
  const stack = stackWith(MANIFEST, FILES);
  const app = mkdtempSync(join(tmpdir(), 'app-'));
  const run = o => () =>
    scaffold('tpl-x', { prefix: 'ht', feature: 'f', appDir: app, ...o }, stack);
  assert.throws(run({ name: 'RoomCard' }), /kebab-case/);
  assert.throws(run({ name: 'room-card-component' }), /must not end with "-component"/);
  assert.throws(run({ name: 'input' }), /FE-NAME-08/);
  assert.throws(run({ name: 'room-card', prefix: 'Ht' }), /--prefix/);
  assert.throws(run({ name: 'room-card', feature: undefined }), /--feature is required/);
  assert.throws(run({ name: 'room-card', variant: 'nope' }), /--variant must be one of/);
  assert.throws(
    () => scaffold('tpl-missing', { name: 'a', prefix: 'ht', appDir: app }, stack),
    /unknown template/
  );
  rmSync(stack, { recursive: true });
  rmSync(app, { recursive: true });
});

test('variant objects select their own files; values render enum members', () => {
  const stack = stackWith(
    {
      variants: {
        enum: { dir: 'feature/__feature__/models', files: 'enum', needsValues: true },
        model: { dir: 'feature/__feature__/models', files: 'model' },
      },
    },
    {}
  );
  const tpl = join(stack, 'skills', 'tpl-x', 'templates');
  mkdirSync(join(tpl, 'enum'), { recursive: true });
  writeFileSync(
    join(tpl, 'enum', '__name__.enum.ts.tpl'),
    'export enum __Name__ {\n__enumMembers__\n}\n'
  );
  const app = mkdtempSync(join(tmpdir(), 'app-'));
  const opts = {
    name: 'room-status',
    feature: 'rooms',
    prefix: 'ht',
    appDir: app,
    variant: 'enum',
  };
  assert.throws(() => scaffold('tpl-x', opts, stack), /--values is required/);
  assert.throws(() => scaffold('tpl-x', { ...opts, values: ['bad'] }, stack), /SCREAMING_CASE/);
  const result = scaffold('tpl-x', { ...opts, values: ['IN_SERVICE', 'FREE'] }, stack);
  assert.equal(
    readFileSync(join(app, result.created[0]), 'utf8'),
    "export enum RoomStatus {\n  InService = 'IN_SERVICE',\n  Free = 'FREE',\n}\n"
  );
  rmSync(stack, { recursive: true });
  rmSync(app, { recursive: true });
});

test('nameless templates and prerequisites', () => {
  const stack = stackWith(
    { nameRequired: false, variants: { core: 'core/http' }, requires: ['core/auth/session.ts'] },
    { 'auth.interceptor.ts.tpl': '// __prefix__\n' }
  );
  const app = mkdtempSync(join(tmpdir(), 'app-'));
  assert.throws(
    () => scaffold('tpl-x', { prefix: 'ht', appDir: app }, stack),
    /missing prerequisite core\/auth\/session.ts/
  );
  mkdirSync(join(app, 'core', 'auth'), { recursive: true });
  writeFileSync(join(app, 'core', 'auth', 'session.ts'), '');
  assert.throws(
    () => scaffold('tpl-x', { name: 'x', prefix: 'ht', appDir: app }, stack),
    /takes no --name/
  );
  assert.deepEqual(scaffold('tpl-x', { prefix: 'ht', appDir: app }, stack).created, [
    'core/http/auth.interceptor.ts',
  ]);
  rmSync(stack, { recursive: true });
  rmSync(app, { recursive: true });
});

test('a file several templates share is written once and kept by the next', () => {
  const stack = stackWith(
    {
      nameRequired: false,
      variants: { app: { dir: '' } },
      keepExisting: ['core/config/brand.config.ts'],
    },
    {
      'core/config/brand.config.ts.tpl': 'export const BRAND = 1;\n',
      'core/layout/__prefix__-shell.ts.tpl': '// shell\n',
    }
  );
  const app = mkdtempSync(join(tmpdir(), 'app-'));
  mkdirSync(join(app, 'core', 'config'), { recursive: true });
  writeFileSync(join(app, 'core', 'config', 'brand.config.ts'), 'export const BRAND = 2;\n');
  const result = scaffold('tpl-x', { prefix: 'ht', appDir: app }, stack);
  assert.deepEqual(result.created, ['core/layout/ht-shell.ts']);
  assert.deepEqual(result.kept, ['core/config/brand.config.ts']);
  assert.equal(
    readFileSync(join(app, 'core', 'config', 'brand.config.ts'), 'utf8'),
    'export const BRAND = 2;\n'
  );
  assert.throws(
    () => scaffold('tpl-x', { prefix: 'ht', appDir: app }, stack),
    /refusing to overwrite: core\/layout\/ht-shell.ts/
  );
  rmSync(stack, { recursive: true });
  rmSync(app, { recursive: true });
});

test('every tpl-* skill has a valid manifest and a sandbox scenario', async () => {
  const { readdirSync } = await import('node:fs');
  const { STACK_ROOT, loadTemplate } = await import('./engine.mjs');
  const { SCENARIOS } = await import('./scenarios.mjs');
  const tplSkills = readdirSync(join(STACK_ROOT, 'skills')).filter(n => n.startsWith('tpl-'));
  assert.ok(tplSkills.length >= 10); // API types are generated by the Factory, not a template (tpl-api-types-from-openapi removed)
  for (const name of tplSkills) {
    const { manifest } = loadTemplate(name);
    assert.ok(Object.keys(manifest.variants).length > 0, `${name}: no variants`);
    assert.ok(
      SCENARIOS.some(s => s[0] === name),
      `${name}: missing from scenarios.mjs`
    );
  }
});

/** Where a template writes its files in the app: the variant's dir, as a path prefix. */
function readVariantDirs(manifest) {
  return Object.values(manifest.variants ?? {})
    .filter(variant => typeof variant === 'object')
    .map(variant => ({ dir: variant.dir, files: variant.files }));
}

test('the stack templates write every shared file with the same content', async () => {
  const { readdirSync } = await import('node:fs');
  const skills = join(import.meta.dirname, '..', 'skills');
  const sources = new Map();
  for (const skill of readdirSync(skills)) {
    const manifestPath = join(skills, skill, 'templates', 'template.json');
    if (!existsSync(manifestPath)) continue;
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    for (const kept of manifest.keepExisting ?? [])
      for (const variant of readVariantDirs(manifest)) {
        const relative = variant.dir ? kept.slice(variant.dir.length + 1) : kept;
        const source = join(skills, skill, 'templates', variant.files, `${relative}.tpl`);
        if (!existsSync(source)) continue;
        sources.set(kept, [
          ...(sources.get(kept) ?? []),
          { skill, content: readFileSync(source, 'utf8') },
        ]);
      }
  }
  for (const [kept, copies] of sources)
    for (const copy of copies)
      assert.equal(
        copy.content,
        copies[0].content,
        `${kept}: ${copy.skill} differs from ${copies[0].skill}`
      );
  assert.ok(sources.get('shared/ui/media-card/media-card.ts')?.length >= 2, 'media-card is shared');
});
