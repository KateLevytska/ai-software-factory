/** The tool whose calls run shell commands: a QA agent starts its tests with it. */
export const SHELL_TOOL = 'Bash';

/** A shell command that runs the product's tests: Playwright itself or the QA stack's npm scripts. */
export const QA_TEST_COMMAND = /\bplaywright\s+test\b|\bnpm\s+run\s+test:(?:api|e2e|sessions)\b/;

/** Where a heredoc starts: what follows is a file's content, not a command the shell runs. */
export const HEREDOC_MARK = '<<';
