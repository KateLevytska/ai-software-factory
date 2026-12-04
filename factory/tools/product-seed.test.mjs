// The product's start values come from one seed per project (run-12: project.yaml repeated them, and
// every agent read that copy after the brand card had changed the product's own).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProductVariables, SEED_FILE } from './product-seed.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOTEL = join(ROOT, 'factory/projects/hotel-booking');

test('the product variables are the seed with the prefix, under the product header', () => {
  const text = buildProductVariables(HOTEL, 'ht');
  assert.match(text, /^# The product's own variables/);
  assert.match(text, /^identity:\n {2}prefix: ht\n {2}name: /m);
  const seed = readFileSync(join(HOTEL, SEED_FILE), 'utf8');
  const body = seed.slice(seed.indexOf('version:'));
  assert.equal(text.replace(/^ {2}prefix: ht\n/m, '').endsWith(body), true);
});

test('a project without a seed or without identity is refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'product-seed-'));
  try {
    assert.throws(() => buildProductVariables(dir, 'ht'), /start values live there/);
    writeFileSync(join(dir, SEED_FILE), 'version: 1\nroles: [ADMIN]\n');
    assert.throws(() => buildProductVariables(dir, 'ht'), /has no identity/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
