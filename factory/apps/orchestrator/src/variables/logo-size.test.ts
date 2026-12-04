// The logo's intrinsic size has one home, the file: the Factory reads it at the brand gate (run-12).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readLogoSize, readPngSize, readSvgSize } from './logo-size.ts';

/** The first 24 bytes of a PNG: its signature and the IHDR chunk's width and height. */
function buildPngHeader(width: number, height: number): Buffer {
  const header = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header);
  header.write('IHDR', 12, 'ascii');
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  return header;
}

test("an SVG's size: its width and height in pixels, else its viewBox", () => {
  assert.deepEqual(readSvgSize('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 40">'), {
    width: 150,
    height: 40,
  });
  assert.deepEqual(readSvgSize('<svg width="196px" height="40" viewBox="0 0 150 40"></svg>'), {
    width: 196,
    height: 40,
  });
  assert.deepEqual(readSvgSize("<svg width='100%' viewBox='0,0,120.5,32'>"), {
    width: 120.5,
    height: 32,
  });
  assert.equal(readSvgSize('<svg width="10em"></svg>'), null);
  assert.equal(readSvgSize('not an svg'), null);
});

test("a PNG's size from its header; other bytes have none", () => {
  assert.deepEqual(readPngSize(buildPngHeader(300, 80)), { width: 300, height: 80 });
  assert.equal(readPngSize(Buffer.from('not a png at all, just text')), null);
});

test('an SVG or a PNG logo has its size; a missing file, a broken PNG or a WebP has none', () => {
  const folder = mkdtempSync(join(tmpdir(), 'logo-size-'));
  try {
    writeFileSync(join(folder, 'logo.svg'), '<svg viewBox="0 0 150 40"/>');
    writeFileSync(join(folder, 'logo.png'), buildPngHeader(300, 80));
    writeFileSync(join(folder, 'broken.png'), 'png');
    writeFileSync(join(folder, 'logo.webp'), 'webp');
    assert.deepEqual(readLogoSize(join(folder, 'logo.svg')), { width: 150, height: 40 });
    assert.deepEqual(readLogoSize(join(folder, 'logo.png')), { width: 300, height: 80 });
    assert.equal(readLogoSize(join(folder, 'broken.png')), null);
    assert.equal(readLogoSize(join(folder, 'logo.webp')), null);
    assert.equal(readLogoSize(join(folder, 'missing.svg')), null);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
