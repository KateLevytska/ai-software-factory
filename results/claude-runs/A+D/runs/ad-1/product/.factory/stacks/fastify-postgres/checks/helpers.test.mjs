import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { listHelpers } from './helpers.mjs';

function materialize(files) {
  const root = mkdtempSync(join(tmpdir(), 'be-helpers-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const FILES = {
  'src/core/accounts.ts':
    '/** The account of an e-mail, whatever its case. */\nexport async function findAccountByEmail(db: Db, email: string): Promise<Account | undefined> {\n  return undefined;\n}\nexport const EMAIL_MAX = 254;\n',
  'src/core/accounts.test.ts': 'export const NOT_LISTED = 1;\n',
  'src/features/auth/repository.ts': 'export function insertSession() {}\n',
  'test/support/sign-in.ts':
    '/** Signs a new customer in and returns the tokens. */\nexport const signInCustomer = async (app: App, input?: Partial<Customer>) => ({});\n',
};

test('--helpers lists the exports of src/core/ and test/support/ with parameters and doc (run-12)', () => {
  const root = materialize(FILES);
  try {
    const text = listHelpers(root);
    assert.match(
      text,
      /src\/core\/accounts\.ts\n {2}findAccountByEmail\(db, email\) — The account of an e-mail, whatever its case\.\n {2}EMAIL_MAX/
    );
    assert.match(
      text,
      /test\/support\/sign-in\.ts\n {2}signInCustomer\(app, input\?\) — Signs a new customer in/
    );
    assert.doesNotMatch(text, /NOT_LISTED|insertSession/, 'no tests and no feature code');
    assert.doesNotMatch(listHelpers(root, 'test/support'), /findAccountByEmail/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
