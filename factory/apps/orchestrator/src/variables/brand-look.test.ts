import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BrandCorners, BrandFieldLabels } from '../../../../packages/contracts/src/index.ts';
import { toBrandLook } from './brand-look.ts';

test("the product's look as the brand card shows it", () => {
  assert.deepEqual(toBrandLook({ corners: 'square', backdropBlurPx: 1, fieldLabels: 'hidden' }), {
    corners: BrandCorners.Square,
    backdropBlurPx: 1,
    fieldLabels: BrandFieldLabels.Hidden,
  });
});

test('a value outside its list falls back to the list’s first, a bad blur to none', () => {
  assert.deepEqual(toBrandLook({ corners: 'oval', backdropBlurPx: -2 }), {
    corners: BrandCorners.Rounded,
    backdropBlurPx: 0,
    fieldLabels: BrandFieldLabels.Visible,
  });
});
