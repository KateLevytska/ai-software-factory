// The backend's shared code as one index: every export of src/core/ and of test/support/ with its
// parameters and the first sentence of its doc comment. A backend run reads this in one call
// instead of opening each shared file to learn what is there, and reuses a query, a schema or a
// test helper instead of writing a second one (BE-CQ-05; run-12: most of its findings were a
// lookup or a test helper that another feature or test/support already had).
//
// Usage: node run.mjs --helpers [--only <part of a path, e.g. test/support>] [--project <backend root, default cwd>]
import { listExports } from '../../../core/checks/export-index.mjs';

const SKIPPED = new Set(['node_modules', 'dist', 'coverage', 'generated']);
const SHARED_FILE = /^(src\/core|test\/support)\/.*\.ts$/;
const TEST_FILE = /\.test\.ts$/;

/** The index as text: one block per shared file, in path order. */
export const listHelpers = (projectRoot, only = '') =>
  listExports(projectRoot, {
    matches: file => SHARED_FILE.test(file) && !TEST_FILE.test(file),
    skipped: SKIPPED,
    only,
  });
