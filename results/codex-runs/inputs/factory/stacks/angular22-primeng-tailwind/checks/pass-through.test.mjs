import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describePassThrough, printPassThrough } from './pass-through.mjs';

function makeLibrary(files) {
  const root = mkdtempSync(join(tmpdir(), 'pass-through-'));
  for (const [path, text] of Object.entries(files)) {
    const file = join(root, 'node_modules/primeng', path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return root;
}

const LIBRARY = {
  'types/primeng-types-selectbutton.d.ts':
    "export interface SelectButtonPassThroughOptions<I = unknown> {\n  /**\n   * Used to pass attributes to the root's DOM element.\n   * @see something\n   */\n  root?: PassThroughOption<HTMLDivElement, I>;\n  /**\n   * Used to pass attributes to the ToggleButton component.\n   */\n  pcToggleButton?: ToggleButtonPassThrough;\n}\nexport interface SelectButtonChangeEvent {\n  value?: any;\n}\n",
  'types/primeng-types-togglebutton.d.ts':
    "export interface ToggleButtonPassThroughOptions<I = unknown> {\n  /**\n   * Used to pass attributes to the content's DOM element.\n   */\n  content?: PassThroughOption<HTMLSpanElement, I>;\n}\n",
  'fesm2022/primeng-selectbutton.mjs': "host: { '[attr.data-p-icon]': 'x' }",
  'fesm2022/primeng-togglebutton.mjs':
    "'[attr.aria-pressed]': 'checked', '[attr.data-p-checked]': 'active', '[attr.aria-label]': 'l'",
};

test('--pt lists the parts of a PrimeNG component and of the components it is made of, with its state attributes (run-12)', () => {
  const root = makeLibrary(LIBRARY);
  try {
    const reference = describePassThrough(root, 'p-selectbutton');
    assert.deepEqual(
      reference.parts.map(part => part.name),
      ['root', 'pcToggleButton', 'pcToggleButton.content']
    );
    assert.equal(reference.parts[0].doc, "Used to pass attributes to the root's DOM element.");
    assert.deepEqual(
      reference.states,
      ['aria-pressed', 'data-p-checked'],
      'no bookkeeping attribute'
    );
    const text = printPassThrough(root, 'p-selectbutton');
    assert.match(text, /^p-selectbutton — parts of its pass-through/);
    assert.match(
      text,
      / {2}pcToggleButton\.content — Used to pass attributes to the content's DOM element\./
    );
    assert.doesNotMatch(text, /value/, 'an event is not a part');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a base the library does not have is said so, not guessed', () => {
  const root = makeLibrary(LIBRARY);
  try {
    assert.equal(describePassThrough(root, 'p-nothing'), null);
    assert.equal(describePassThrough(root, 'native'), null);
    assert.match(printPassThrough(root, 'p-nothing'), /no such component in the installed PrimeNG/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
