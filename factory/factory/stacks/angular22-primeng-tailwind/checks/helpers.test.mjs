import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { listHelpers } from './helpers.mjs';

function materialize(files) {
  const root = mkdtempSync(join(tmpdir(), 'fe-helpers-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const FILES = {
  'shared/ui/button/button.ts':
    "import { Component, input, output } from '@angular/core';\n\n/** The product's one button. More text. */\n@Component({\n  selector: 'ht-button',\n  templateUrl: './button.html',\n})\nexport class Button {\n  readonly variant = input(ButtonVariant.Primary);\n  readonly label = input.required<string>();\n  readonly pressed = output<void>();\n  protected readonly look = computed(() => 1);\n}\n",
  'shared/ui/button/button.html':
    '<button><ng-content select="[slot=icon]" /><ng-content /></button>\n',
  'shared/ui/button/button.spec.ts': 'export const NOT_LISTED = 1;\n',
  'shared/ui/base-field/base-field.ts':
    '/** What every field shares. */\n@Directive()\nexport abstract class BaseField<T> {\n  readonly label = input.required<string>();\n}\n',
  'shared/ui/text-field/text-field.ts':
    "@Component({ selector: 'ht-text-field', template: '<input />' })\nexport class TextField extends BaseField<string> {\n  readonly value = model('');\n}\n",
  'shared/utils/count-nights.util.ts':
    '/** Nights between two dates of a stay. */\nexport function countNights(checkIn: string, checkOut: string): number {\n  return 1;\n}\n',
  'core/config/product.config.ts': 'export const PRODUCT_CONFIG = { a: 1 };\n',
  'feature/hotels/hotels-page.ts': 'export class HotelsPage {}\n',
  'shared/api/generated/api-models.ts': 'export interface Hotel {}\n',
};

test('--helpers lists shared components with tag, inputs, outputs and slots, and the exports of shared/ and core/ (run-12)', () => {
  const root = materialize(FILES);
  try {
    const text = listHelpers(root);
    assert.match(
      text,
      /shared\/ui\/button\/button\.ts\n {2}<ht-button> Button — inputs: variant, label\*; outputs: pressed; slots: \[slot=icon\], default — The product's one button\./
    );
    assert.match(text, /class BaseField — inputs: label\* — What every field shares\./);
    assert.match(text, /<ht-text-field> TextField extends BaseField — inputs: value/);
    assert.match(text, /countNights\(checkIn, checkOut\) — Nights between two dates of a stay\./);
    assert.match(text, /core\/config\/product\.config\.ts\n {2}PRODUCT_CONFIG/);
    assert.doesNotMatch(
      text,
      /NOT_LISTED|HotelsPage|api-models/,
      'no specs, features or generated code'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--only narrows the index to the paths that contain it', () => {
  const root = materialize(FILES);
  try {
    const text = listHelpers(root, 'shared/utils');
    assert.match(text, /countNights/);
    assert.doesNotMatch(text, /ht-button|PRODUCT_CONFIG/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
