import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listTemplateIcons, writeTemplateIcons } from './template-icons.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS = join(ROOT, 'factory/stacks/angular22-primeng-tailwind/skills');
const SET = JSON.parse(
  readFileSync(join(ROOT, 'factory/core/design/prototype/primeicons.json'), 'utf8')
);

test("every icon the stack's templates draw is in the stack's set, so init writes them all", () => {
  const names = listTemplateIcons(SKILLS);
  assert.ok(names.includes('bars') && names.includes('eye-slash'), names.join(', '));
  assert.deepEqual(
    names.filter(name => !(name in SET)),
    [],
    'a template icon outside the set has no file'
  );
});

test("the templates' icons are written in the brand's form; a file the designer drew stays", () => {
  const dir = mkdtempSync(join(tmpdir(), 'template-icons-'));
  try {
    const skills = join(dir, 'skills');
    const icons = join(dir, 'icons');
    mkdirSync(join(skills, 'tpl-a/templates/files'), { recursive: true });
    writeFileSync(
      join(skills, 'tpl-a/templates/files/a.html.tpl'),
      '<__prefix__-icon name="bell" /><__prefix__-icon class="x" name="check" />'
    );
    mkdirSync(icons);
    writeFileSync(join(icons, 'check.svg'), '<svg id="icon">own</svg>\n');
    const { written, missing } = writeTemplateIcons({
      skillsDir: skills,
      iconsDir: icons,
      set: SET,
    });
    assert.deepEqual(written, ['bell']);
    assert.deepEqual(missing, []);
    assert.match(readFileSync(join(icons, 'bell.svg'), 'utf8'), /^<svg[^>]* id="icon">/);
    assert.equal(readFileSync(join(icons, 'check.svg'), 'utf8'), '<svg id="icon">own</svg>\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
