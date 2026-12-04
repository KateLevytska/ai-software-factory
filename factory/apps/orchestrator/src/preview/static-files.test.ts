import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StaticFiles } from './static-files.ts';

const SITE = 'http://localhost:4201';
const MOCKUP = '<html><title>Login</title></html>';
const APP_NOT_FOUND = '<html><app-root ng-version="22"></app-root></html>';

function repository(): string {
  const root = mkdtempSync(join(tmpdir(), 'static-files-'));
  mkdirSync(join(root, 'frontend', 'public', 'mockups'), { recursive: true });
  mkdirSync(join(root, 'frontend', 'src'), { recursive: true });
  writeFileSync(join(root, 'frontend', 'src', 'main.ts'), '');
  writeFileSync(join(root, 'frontend', 'public', 'mockups', 'login.html'), MOCKUP);
  return root;
}

test('static files: only files of public/ are served ones, by their path on the site', () => {
  const statics = new StaticFiles({ folder: 'frontend', repositoryRoot: '/repo', siteUrl: SITE });
  assert.deepEqual(
    statics.listServed([
      'frontend/public/mockups/login.html',
      'frontend/src/app/app.ts',
      'docs/design/screens/login.md',
    ]),
    ['mockups/login.html']
  );
});

test('static files: a merged mockup is waited for until the site serves it as on disk, after a build (run-8)', async () => {
  const root = repository();
  try {
    const touched: string[] = [];
    let built = false;
    const statics = new StaticFiles({
      folder: 'frontend',
      repositoryRoot: root,
      siteUrl: SITE,
      everyMs: 0,
      touch: file => {
        touched.push(file);
        built = true;
      },
      readBody: async url => {
        assert.equal(url, `${SITE}/mockups/login.html`);
        return Buffer.from(built ? MOCKUP : APP_NOT_FOUND);
      },
    });
    assert.equal(await statics.refresh(['mockups/login.html', 'mockups/deleted.html']), true);
    assert.deepEqual(
      touched,
      [join(root, 'frontend', 'src', 'main.ts')],
      'the entry file starts a build'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('static files: a site that keeps answering the app instead of the mockup is reported, not waited for forever', async () => {
  const root = repository();
  try {
    const statics = new StaticFiles({
      folder: 'frontend',
      repositoryRoot: root,
      siteUrl: SITE,
      everyMs: 0,
      timeoutMs: 0,
      touch: () => undefined,
      readBody: async () => Buffer.from(APP_NOT_FOUND),
    });
    assert.equal(await statics.refresh(['mockups/login.html']), false);
    assert.equal(await statics.refresh([]), true, 'nothing to wait for');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
