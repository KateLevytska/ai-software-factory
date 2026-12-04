import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  findDroppedClasses,
  findMissingComponents,
  findIconDrawingProblems,
  findWrongBases,
  readTaskComponents,
} from './design-system.mjs';

function makeFrontend(files) {
  const root = mkdtempSync(join(tmpdir(), 'design-system-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const COMPONENTS =
  '<template data-component="ht-button"><button></button></template>' +
  '<template data-component="ht-password-strength"><div></div></template>' +
  '<template data-component="ht-header"><header></header></template>' +
  '<template data-component="ht-unused"><div></div></template>';

test('a component a screen uses and the product lacks is a finding', () => {
  const root = makeFrontend({
    'public/mockups/components.html': COMPONENTS,
    'public/mockups/register.html':
      '<ht-header></ht-header><ht-button>Go</ht-button><ht-password-strength></ht-password-strength>',
    'src/app/shared/ui/button/button.ts': "@Component({ selector: 'ht-button' })",
  });
  try {
    const missing = findMissingComponents(root);
    assert.deepEqual(
      missing.map(finding => finding.tag),
      ['ht-password-strength']
    );
    assert.match(missing[0].message, /register\.html/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('templates no screen uses, the shell and the prototype index are not findings', () => {
  const root = makeFrontend({
    'public/mockups/components.html': COMPONENTS,
    'public/mockups/index.html': '<ht-unused></ht-unused>',
    'public/mockups/home.html': '<ht-header></ht-header><ht-button>Go</ht-button>',
    'src/app/shared/ui/button/button.ts': "@Component({ selector: 'ht-button' })",
  });
  try {
    assert.deepEqual(findMissingComponents(root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a build task judges the group its text names, used by a screen or not', () => {
  const root = makeFrontend({
    'public/mockups/components.html': COMPONENTS,
    'public/mockups/register.html':
      '<ht-button>Go</ht-button><ht-password-strength></ht-password-strength>',
    'src/app/shared/ui/button/button.ts': "@Component({ selector: 'ht-button' })",
  });
  try {
    const group = readTaskComponents(
      'Design system: the basics\nBuild ht-button and ht-unused from components.html.'
    );
    assert.deepEqual([...group], ['ht-button', 'ht-unused']);
    assert.deepEqual(
      findMissingComponents(root, group).map(finding => finding.tag),
      ['ht-unused'],
      "ht-password-strength is another group's"
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a component drawn on a PrimeNG base must use it, as an element or a directive', () => {
  const root = makeFrontend({
    'public/mockups/components.html':
      '<template data-component="ht-button" data-base="p-button"><button></button></template>' +
      '<template data-component="ht-select" data-base="p-select"><div></div></template>' +
      '<template data-component="ht-card" data-base="native"><article></article></template>',
    'public/mockups/hotels.html':
      '<ht-button></ht-button><ht-select></ht-select><ht-card></ht-card>',
    'src/app/shared/ui/button/button.ts': "@Component({ selector: 'ht-button' })",
    'src/app/shared/ui/button/button.html': '<button pButton type="button"><ng-content /></button>',
    'src/app/shared/ui/select/select.ts': "@Component({ selector: 'ht-select' })",
    'src/app/shared/ui/select/select.html': '<div class="h-11"><select></select></div>',
    'src/app/shared/ui/card/card.ts':
      "@Component({ selector: 'ht-card', template: '<article></article>' })",
  });
  try {
    const wrong = findWrongBases(root);
    assert.deepEqual(
      wrong.map(finding => finding.tag),
      ['ht-select']
    );
    assert.match(wrong[0].message, /drawn on p-select/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a component composed of a shared component is built on the base of that component', () => {
  const root = makeFrontend({
    'public/mockups/components.html':
      '<template data-component="ht-dialog" data-base="p-dialog"><div></div></template>' +
      '<template data-component="ht-confirm-dialog" data-base="p-dialog"><ht-dialog></ht-dialog></template>',
    'public/mockups/hotels.html': '<ht-dialog></ht-dialog><ht-confirm-dialog></ht-confirm-dialog>',
    'src/app/shared/ui/dialog/dialog.ts': "@Component({ selector: 'ht-dialog' })",
    'src/app/shared/ui/dialog/dialog.html': '<p-dialog><ng-content /></p-dialog>',
    'src/app/shared/ui/confirm-dialog/confirm-dialog.ts':
      "@Component({ selector: 'ht-confirm-dialog' })",
    'src/app/shared/ui/confirm-dialog/confirm-dialog.html': '<ht-dialog><ht-button /></ht-dialog>',
  });
  try {
    assert.deepEqual(findWrongBases(root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the icon component draws every icon by its name from the brand folder, judged when the task builds it', () => {
  const byCase = makeFrontend({
    'public/mockups/components.html':
      '<template data-component="ht-icon" data-base="native"><svg></svg></template>',
    'src/app/shared/ui/icon/icon.ts':
      "@Component({ selector: 'ht-icon', templateUrl: './icon.html' })",
    'src/app/shared/ui/icon/icon.html':
      '@switch (name()) { @case (\'search\') { <svg data-p-icon="search"></svg> } }',
  });
  const byName = makeFrontend({
    'public/mockups/components.html':
      '<template data-component="ht-icon" data-base="native"><svg></svg></template>',
    'src/app/shared/ui/icon/icon.ts':
      "@Component({ selector: 'ht-icon', templateUrl: './icon.html' })",
    'src/app/shared/ui/icon/icon.html':
      '<svg aria-hidden="true"><use [attr.href]="\'/brand/icons/\' + name() + \'.svg#icon\'" /></svg>',
  });
  try {
    assert.match(findIconDrawingProblems(byCase)[0].message, /draws icons one by one/);
    assert.deepEqual(findIconDrawingProblems(byCase, new Set(['ht-button'])), [], 'another group');
    assert.deepEqual(findIconDrawingProblems(byName, new Set(['ht-icon'])), []);
  } finally {
    rmSync(byCase, { recursive: true, force: true });
    rmSync(byName, { recursive: true, force: true });
  }
});

test('a class of a native template that the product writes nowhere is a finding of the build task (run-12)', () => {
  const page =
    '<template data-component="ht-loader" data-base="native"><div class="flex min-h-64 flex-1 items-center"><slot><p class="sample-only">…</p></slot><p data-showcase class="note-for-owner">state</p></div></template>' +
    '<template data-component="ht-row" data-base="native"><div class="has-[>span:only-child:empty]:hidden gap-2"></div></template>' +
    '<template data-component="ht-toast" data-base="p-toast"><div class="only-in-the-preset"></div></template>';
  const root = makeFrontend({
    'public/mockups/components.html': page,
    'src/app/shared/ui/loader/loader.ts': "@Component({ selector: 'ht-loader' })",
    'src/app/shared/ui/loader/loader.html': '<div class="flex items-center absolute"></div>',
    'src/app/shared/ui/loader/loader.spec.ts': "expect(el.className).toContain('min-h-64');",
    'src/app/shared/ui/row/row.ts': "@Component({ selector: 'ht-row' })",
    'src/app/shared/ui/row/row.constants.ts':
      "export const ROW_CLASS = 'has-[>span:only-child:empty]:hidden';",
    'src/app/shared/ui/other/other.html': '<div class="gap-2"></div>',
    'src/app/shared/ui/toast/toast.ts': "@Component({ selector: 'ht-toast' }) // <p-toast>",
  });
  try {
    const group = readTaskComponents('Built design system: ht-loader, ht-row, ht-toast');
    const found = findDroppedClasses(root, group);
    assert.deepEqual(
      found.map(finding => finding.tag),
      ['ht-loader'],
      'the row keeps its classes (one in its constants, one shared); a library base is not judged'
    );
    assert.match(
      found[0].message,
      /'min-h-64', 'flex-1'/,
      'a spec that names a class does not write it'
    );
    assert.doesNotMatch(found[0].message, /sample-only|note-for-owner|items-center/);
    assert.deepEqual(
      findDroppedClasses(root),
      [],
      'a screen task is not judged for another task’s build'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
