// A path inside a shell command, quoted when it needs to be: the Factory lives in
// "Local Sites" on the owner's Mac, and an unquoted space splits the path in two
// (run-7: init-workspace's skeleton check could not find run.mjs). One rule for the
// orchestrator's gate commands and the tools.

/** Characters a shell never splits or expands. */
const SAFE_SHELL_PATH = /^[\w@%+=:,./-]+$/;

/** The path as is when it is safe, else in single quotes (a quote inside closed and escaped). */
export const quoteShellPath = path =>
  SAFE_SHELL_PATH.test(path) ? path : `'${path.replace(/'/g, `'\\''`)}'`;
