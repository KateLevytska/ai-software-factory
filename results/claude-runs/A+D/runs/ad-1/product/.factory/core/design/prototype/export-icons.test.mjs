import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { exportIcons, formatBrandIcon, listNamedIcons } from './export-icons.mjs';

const SEARCH =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M1 1"></path></svg>';

test('a PrimeIcon becomes a brand icon: its root is #icon and has no size of its own', () => {
  assert.equal(
    formatBrandIcon(SEARCH),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" id="icon"><path d="M1 1"></path></svg>'
  );
});

test('the icons of the mockups: <…-icon name> and a component icon, each once', () => {
  assert.deepEqual(
    listNamedIcons([
      '<ht-icon name="search" class="size-5"></ht-icon><ht-button icon="download">',
      '<acme-icon label="Пошук" name="search"></acme-icon><ht-icon name="home" />',
    ]),
    ['search', 'download', 'home']
  );
});

test('the export writes the PrimeIcons the folder lacks, keeps own icons and names the rest', () => {
  const root = mkdtempSync(join(tmpdir(), 'export-icons-'));
  const mockupsDir = join(root, 'mockups');
  const iconsDir = join(root, 'brand', 'icons');
  mkdirSync(mockupsDir);
  mkdirSync(iconsDir, { recursive: true });
  writeFileSync(
    join(mockupsDir, 'search.html'),
    '<ht-icon name="search"></ht-icon><ht-icon name="wifi"></ht-icon><ht-icon name="pool"></ht-icon>'
  );
  writeFileSync(join(iconsDir, 'wifi.svg'), '<svg id="icon">own</svg>');
  try {
    const set = { search: SEARCH, wifi: SEARCH };
    assert.deepEqual(exportIcons({ mockupsDir, iconsDir, set }), {
      written: ['search'],
      missing: ['pool'],
    });
    assert.match(readFileSync(join(iconsDir, 'search.svg'), 'utf8'), /id="icon"/);
    assert.equal(readFileSync(join(iconsDir, 'wifi.svg'), 'utf8'), '<svg id="icon">own</svg>');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
