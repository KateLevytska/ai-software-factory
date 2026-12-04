// How a photo is sent comes from the `photos` variables only: the server's limit and the console's
// compression read the same values (run-8 BUG-38, DEF-IMG-01…05).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { MAX_ASSET_BYTES } from '../project/assets.ts';
import { readPhotoRules, toPhotoRules } from './photo-rules.ts';

const FACTORY_ROOT = resolve(import.meta.dirname, '../../../..');

test('the Factory defaults give the photo rules: 2 MB to the server, WebP of up to 200 KB', () => {
  const rules = readPhotoRules(FACTORY_ROOT);
  assert.equal(rules.maxUploadBytes, 2_097_152);
  assert.equal(rules.targetBytes, 204_800);
  assert.equal(rules.outputFormat, 'image/webp');
  assert.deepEqual(rules.quality, { start: 1, floor: 0.75, step: 0.05 });
  assert.equal(MAX_ASSET_BYTES, rules.maxUploadBytes, 'the server takes its limit from them');
});

test('a missing or wrong photo value stops the Factory instead of a guess', () => {
  assert.throws(() => toPhotoRules({ formats: ['image/png'] }), /photos\.maxUploadBytes/);
  assert.throws(() => toPhotoRules({}), /photos\.formats/);
});
