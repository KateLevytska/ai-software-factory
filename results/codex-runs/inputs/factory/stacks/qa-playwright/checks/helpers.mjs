// The QA root's helpers as one index: every export of support/ and of the page objects with its
// parameters and the first sentence of its doc comment. A QA run reads this once instead of
// opening each support file to learn what is there, and reuses a helper instead of writing a
// second one (QA-CQ-03, QA-CQ-13, QA-CQ-14).
//
// Usage: node run.mjs --helpers [--only <part of a path>] [--project <QA root, default cwd>]
import { listExports } from '../../../core/checks/export-index.mjs';

const SKIPPED = new Set(['node_modules', 'reports', 'test-results', 'playwright-report', '.auth']);
const HELPER_FILE = /^support\/.*\.ts$|\.page\.ts$/;

/** The index as text: one block per helper file, in path order. */
export const listHelpers = (projectRoot, only = '') =>
  listExports(projectRoot, { matches: file => HELPER_FILE.test(file), skipped: SKIPPED, only });
