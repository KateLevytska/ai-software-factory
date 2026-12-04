// The Factory's policy for an agent's tools (thesis 3.3): which files a role may open and
// change, which shell commands it may run, which network it may reach. Every tool call of a
// session passes through `createToolPolicy` before it runs; a refusal comes back to the agent as the
// tool's result, marked with POLICY so the timeline can tell it from an error.
import { tmpdir } from 'node:os';
import { canonicalPath, isWithin, resolveProductPath } from './file-scope.ts';
import { delimiter, dirname, isAbsolute, relative, resolve } from 'node:path';
import type { AgentRole } from '../../../../packages/contracts/src/index.ts';

/** Marks a refusal of the Factory's policy in tool results, so the timeline can tell it from an error. */
export const POLICY = '[factory policy]';

export const FILE_WRITE_TOOLS: ReadonlySet<string> = new Set([
  'Write',
  'Edit',
  'MultiEdit',
  'NotebookEdit',
]);

/** Shell commands no role runs: network, package changes, git history (the orchestrator owns branches and commits). */
const FORBIDDEN_COMMANDS: readonly (readonly [RegExp, string])[] = [
  [
    /\bgit\s+(push|pull|fetch|clone|commit|checkout|switch|reset|rebase|merge|stash|restore|worktree|remote|tag|cherry-pick|revert|clean|am|apply|gc|filter-branch)\b/,
    'the Factory owns branches and commits: use git only to read (status, diff, log, show)',
  ],
  [/\bgit\s+branch\s+-[dDmM]/, 'the Factory owns branches'],
  [
    /\b(npm|pnpm|yarn)\s+(install|i|ci|uninstall|remove|add|update|upgrade|link)\b/,
    'dependencies are fixed by the stack profile (agentsMayInstallPackages: false)',
  ],
  [
    /\b(?:pip3?|pipx|uv\s+pip|python3?\s+-m\s+pip)\s+install\b|\bbrew\s+install\b/,
    'no package installs: the stack fixes the dependencies (S-1)',
  ],
  [
    /\bnpx\s+(?:-\S+\s+)*?(?:-y|--yes|-p|--package)(?:[\s=]|$)|\bnpm\s+(?:exec|x)\b[^|;&\n]*\s(?:-y|--yes)\b|\b(?:pnpm|yarn)\s+dlx\b|\bbunx\b|\bpipx\s+run\b/,
    'npx runs only the packages installed in your layer; it never downloads one (S-1)',
  ],
  [/\bnpm_config_yes\s*=/i, 'npx never downloads a package: npm_config_yes stays false (S-1)'],
  [/\brm\s+-[a-zA-Z]*r[a-zA-Z]*f?\s+(\/|~|\.\.)/, 'no recursive removal outside the repository'],
  [
    /--repeat-each\b|\b(?:for|while|until)\b[\s\S]{0,300}?\bdo\b[\s\S]{0,300}?\b(?:playwright\s+test|vitest|jest|npm\s+(?:run\s+)?test)\b/,
    'run your tests once after writing them and once after each fix: no repeats (--repeat-each, a loop). A test that fails only sometimes is a finding to report, not something to re-run (owner, 01.12: QA B-13 ran its suite 3 and 5 times in loops)',
  ],
  [
    /\btail\b[^|;&\n]*\s(-[a-zA-Z]*[fF][a-zA-Z]*|--follow)\b|\bwatch\s/,
    'nothing that waits forever: run the command in the foreground and read its output (run-6: a `tail -f` kept a session open after the work was done)',
  ],
];

/** Why a Bash call may not run in the background: a session must end when its work does (run-6). */
const BACKGROUND_REFUSAL =
  'no background commands: run it in the foreground with the Bash timeout it needs (up to 10 min) and read its output; a session waits for its background commands, so one that never ends keeps the task from finishing';

/** Programs a read-only role (a reviewer) may run in a shell. */
export const READ_ONLY_PROGRAMS: ReadonlySet<string> = new Set([
  'ls',
  'cat',
  'head',
  'tail',
  'grep',
  'rg',
  'find',
  'wc',
  'sed',
  'awk',
  'sort',
  'uniq',
  'cut',
  'echo',
  'pwd',
  'tree',
  'diff',
  'jq',
  'test',
  '[',
  'true',
  'file',
  'stat',
  'git',
  'cd',
  'nl',
  'tr',
  'xargs',
  'basename',
  'dirname',
  'realpath',
  'read',
]);
const READ_ONLY_GIT = /^git\s+(diff|log|show|status|ls-files|blame|rev-parse|grep)\b/;

/** Words that end a command. */
const SEPARATORS: ReadonlySet<string> = new Set([';', '&', '|', '(', ')']);
/** Words that redirect input or output. */
const REDIRECTS: ReadonlySet<string> = new Set(['<', '>']);
/** Characters that are words of their own. */
const SHELL_BREAKS = ';|&()<>';
/** Programs whose first operand is a pattern or a script, not a path. */
const PATTERN_FIRST: ReadonlySet<string> = new Set([
  'grep',
  'egrep',
  'fgrep',
  'rg',
  'sed',
  'awk',
  'gawk',
  'jq',
  'perl',
]);
const PATTERN_FLAG = /^(-e|--regexp|-f)$/;
/** Interpreters whose -c / -e operand is code. */
const INLINE_CODE: ReadonlySet<string> = new Set([
  'python',
  'python3',
  'node',
  'bash',
  'sh',
  'zsh',
  'tsx',
  'deno',
  'psql',
  'sqlite3',
]);
const CODE_FLAG = /^(-c|-e|--eval|-p|--print|--command)$/;
/** Interpreters a role without the OS sandbox may run only on a script file (S-1). */
const INTERPRETERS: ReadonlySet<string> = new Set([...INLINE_CODE, 'perl', 'ruby', 'dash', 'php']);
/** The inline-code flags of perl, ruby and php. */
const SCRIPT_FLAG = /^(-[eE]|-r)$/;
/** Programs that run the command after them: the program they run is the one judged. */
const WRAPPERS: ReadonlySet<string> = new Set(['xargs', 'timeout', 'nohup', 'nice', 'command']);
/** A pipe into an interpreter that names no script: it runs the text it is fed. */
const PIPE_INTO_INTERPRETER =
  /\|\s*(?:[A-Za-z_]\w*=\S*\s+)*(?:\S*\/)?(?:node|python3?|bash|sh|zsh|dash|perl|ruby|deno|tsx|php)(?:\s+-\S+)*\s*(?=$|[;&|)\n])/m;
/** Programs that act on the machine, not on the repository: apps, the keychain, services (S-1). */
const MACHINE_PROGRAMS: ReadonlySet<string> = new Set([
  'osascript',
  'open',
  'security',
  'launchctl',
  'defaults',
  'pbcopy',
  'pbpaste',
  'screencapture',
  'sudo',
  'su',
]);
/** Why inline code is refused, and what to do instead. */
const INLINE_REFUSAL =
  'no inline code in a role without the OS sandbox (node -e, python3 -c, bash -c, python3 - <<EOF, a pipe into an interpreter): the policy cannot read it. Change files with Write or Edit, read JSON with jq, run checks with the npm scripts; a helper you need goes into a file of your layer, reviewed with your work';
/** Programs that print their operands: none of them is a path. */
const TEXT_ONLY: ReadonlySet<string> = new Set(['echo', 'printf']);
/** Words before the program: `export X=1 node …`, `env …`, `time …`, `exec …`. */
const PREFIX_WORDS: ReadonlySet<string> = new Set(['export', 'env', 'time', 'exec']);
const ASSIGNMENT = /^[A-Za-z_]\w*=/;

/** Programs that reach the network; only curl/wget to the running product may pass (QA). */
const NETWORK_PROGRAMS: ReadonlySet<string> = new Set([
  'curl',
  'wget',
  'ssh',
  'scp',
  'rsync',
  'nc',
  'netcat',
  'telnet',
  'ftp',
]);
const PRODUCT_CLIENTS: ReadonlySet<string> = new Set(['curl', 'wget']);
const URL_LIKE = /^(https?:\/\/|localhost[:/]|127\.0\.0\.1[:/])/;
const UPLOAD_FLAG = (word: string): boolean =>
  word === '-T' || word === '--upload-file' || /^-[^-]*K/.test(word) || word === '--config';

/** Folders any role may use for scratch files and output. */
const TEMP_DIRS = [tmpdir(), '/tmp', '/private/tmp', '/dev/null', '/dev/stdout', '/dev/stderr'];

const isInside = (path: string, dir: string): boolean => {
  const rel = relative(dir, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};
/** A word that may name a file: not empty, not text over lines, not a URL or the product's address. */
const isPathLike = (value: string): boolean =>
  Boolean(value) &&
  !value.includes('\n') &&
  !value.includes('://') &&
  !/^\$\{?(API_URL|BASE_URL)\b/.test(value);
/** A path in the home folder: outside every repository. */
const isHomePath = (value: string): boolean =>
  value.startsWith('~') || value.includes('$HOME') || value.includes('${HOME}');
const isInTemp = (path: string): boolean => TEMP_DIRS.some(dir => isInside(path, dir));
const extractProgramName = (word: string): string => word.split('/').pop() ?? '';
/** `cd` without an operand goes home, which is outside the repository. */
const HOME = '~';

// --- reading a shell line ---------------------------------------------------------------------

/** Reads a shell command character by character into words (see splitShellWords). */
class ShellTokenizer {
  private readonly command: string;
  private readonly words: string[] = [];
  private word = '';
  private quote: string | null = null;
  /** A word was started (`''` is a word too). */
  private started = false;
  private index = 0;

  constructor(command: string) {
    this.command = command;
  }

  tokenize(): string[] {
    for (; this.index < this.command.length; this.index++)
      this.readChar(this.command[this.index] ?? '');
    this.endWord();
    return this.words;
  }

  private readChar(char: string): void {
    if (this.quote) return this.readQuoted(char);
    if (char === "'" || char === '"') return this.openQuote(char);
    if (char === '\\' && this.hasNext()) return this.readEscape();
    if (/\s/.test(char) || SHELL_BREAKS.includes(char)) return this.endWordAt(char);
    this.appendChar(char);
  }

  private readQuoted(char: string): void {
    if (char === this.quote) this.quote = null;
    else if (char === '\\' && this.quote === '"' && this.hasNext())
      this.word += this.command[++this.index];
    else this.word += char;
  }

  private openQuote(char: string): void {
    this.quote = char;
    this.started = true;
  }

  /** `\x` is x; a backslash before a line break continues the line. */
  private readEscape(): void {
    const next = this.command[++this.index] ?? '';
    if (next !== '\n') this.appendChar(next);
  }

  private endWordAt(char: string): void {
    this.endWord();
    if (char === '\n') this.words.push(';');
    else if (!/\s/.test(char)) this.words.push(char);
  }

  private appendChar(char: string): void {
    this.word += char;
    this.started = true;
  }

  private endWord(): void {
    if (this.started || this.word) this.words.push(this.word);
    this.word = '';
    this.started = false;
  }

  private hasNext(): boolean {
    return this.index + 1 < this.command.length;
  }
}

/**
 * Splits a shell command into words, honouring quotes and backslash escapes (enough
 * to see paths). Separators ; | & ( ) < > are words of their own; a line break
 * outside quotes ends a command like `;`.
 */
export function splitShellWords(command: string): string[] {
  return new ShellTokenizer(command).tokenize();
}

/** The script with the text inside quotes emptied: what is left is shell syntax. */
export function stripQuotedText(script: string): string {
  return script.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, "''");
}

/** Names of the here-documents a line opens (`<<EOF`, `<<-'END'`). */
const findOpenedHeredocs = (line: string): string[] =>
  [...line.matchAll(/(?<!<)<<-?\s*(['"]?)([A-Za-z_][\w.-]*)\1/g)].map(match => match[2] ?? '');

/** The command without the bodies of its here-documents (text fed to a program, not paths). */
export function removeHeredocs(command: string): string {
  const out: string[] = [];
  const pending: string[] = [];
  for (const line of command.split('\n')) {
    if (!pending.length) {
      out.push(line);
      pending.push(...findOpenedHeredocs(line));
      continue;
    }
    if (line.trim() === pending[0]) pending.shift();
  }
  return out.join('\n');
}

/** One command of a shell line: its words and the targets of its redirections. */
interface ShellCommand {
  readonly words: string[];
  readonly redirects: string[];
  readonly reads: string[];
}

const createEmptyCommand = (): ShellCommand => ({ words: [], redirects: [], reads: [] });
const hasContent = (command: ShellCommand): boolean =>
  command.words.length > 0 || command.redirects.length > 0 || command.reads.length > 0;

/** The target of a redirection at `start` (`>`, `>>`, `<`) and the last token it takes. */
function findRedirect(
  tokens: readonly string[],
  start: number
): { end: number; target: string | null } {
  let end = start;
  while (tokens[end + 1] === '>' || tokens[end + 1] === '<') end++;
  const next = tokens[end + 1];
  if (next === undefined || SEPARATORS.has(next)) return { end, target: null };
  return { end: end + 1, target: next };
}

/** Reads the tokens of a shell line into commands (see parseCommands). */
class CommandParser {
  private readonly commands: ShellCommand[] = [];
  private readonly tokens: string[];
  private current = createEmptyCommand();
  private index = 0;

  constructor(script: string) {
    this.tokens = splitShellWords(script);
  }

  parse(): ShellCommand[] {
    for (; this.index < this.tokens.length; this.index++)
      this.readToken(this.tokens[this.index] ?? '');
    this.endCommand();
    return this.commands;
  }

  private readToken(token: string): void {
    if (REDIRECTS.has(token)) return this.readRedirection();
    if (SEPARATORS.has(token)) return this.endCommand();
    this.current.words.push(token);
  }

  private readRedirection(): void {
    const redirect = findRedirect(this.tokens, this.index);
    if (redirect.target !== null)
      (this.tokens[this.index] === '<' ? this.current.reads : this.current.redirects).push(
        redirect.target
      );
    this.index = redirect.end;
  }

  private endCommand(): void {
    if (hasContent(this.current)) this.commands.push(this.current);
    this.current = createEmptyCommand();
  }
}

/** Commands of a shell line: words between separators, with redirection targets marked. */
export function parseCommands(script: string): ShellCommand[] {
  return new CommandParser(script).parse();
}

/** Where the program of a command is: after `X=1` assignments and one of `export env time exec`. */
function findProgramIndex(words: readonly string[]): number {
  let start = 0;
  while (start < words.length && ASSIGNMENT.test(words[start] ?? '')) start++;
  return PREFIX_WORDS.has(words[start] ?? '') ? start + 1 : start;
}

/** How the policy reads one argument of a command. */
enum ArgumentKind {
  /** Inline code of an interpreter (`node -e …`): its text is not a path. */
  Code = 'code',
  /** The pattern of a search (`grep -e …`). */
  Pattern = 'pattern',
  Option = 'option',
  Word = 'word',
  /** The value of the previous code or pattern flag. */
  Skipped = 'skipped',
}

function classifyArgument(program: string, word: string): ArgumentKind {
  if (INLINE_CODE.has(program) && CODE_FLAG.test(word)) return ArgumentKind.Code;
  if (PATTERN_FIRST.has(program) && PATTERN_FLAG.test(word)) return ArgumentKind.Pattern;
  return word.startsWith('-') ? ArgumentKind.Option : ArgumentKind.Word;
}

/** The value of `--option=value`, the only part of an option that may be a path. */
const extractOptionValue = (word: string): string[] => {
  const value = /^--?[\w-]+=(.*)$/s.exec(word)?.[1];
  return value ? [value] : [];
};

/** The arguments of a program that may name files: no options, patterns or inline code. */
function collectOperands(program: string, args: readonly string[]): string[] {
  const operands: string[] = [];
  let patternSeen = !PATTERN_FIRST.has(program);
  let skipNext = false;
  for (const word of args) {
    const kind: ArgumentKind = skipNext ? ArgumentKind.Skipped : classifyArgument(program, word);
    skipNext = kind === ArgumentKind.Code || kind === ArgumentKind.Pattern;
    patternSeen ||= kind === ArgumentKind.Pattern;
    if (kind === ArgumentKind.Option) operands.push(...extractOptionValue(word));
    else if (kind === ArgumentKind.Word && !patternSeen) patternSeen = true;
    else if (kind === ArgumentKind.Word) operands.push(word.replace(ASSIGNMENT, ''));
  }
  return operands;
}

/** The words of one command that may name files: no options, patterns, inline code or plain text. */
export function findPathOperands(words: readonly string[]): {
  program: string;
  operands: string[];
} {
  const start = findProgramIndex(words);
  const program = extractProgramName(words[start] ?? '');
  if (TEXT_ONLY.has(program)) return { program, operands: [] };
  return { program, operands: collectOperands(program, words.slice(start + 1)) };
}

// --- what the agent is told, and the network ---------------------------------------------------

/**
 * The agent's shell runs on the Factory's own Node (run-3, case 8): its profile (nvm in
 * ~/.zshrc) may put another Node first, so every Bash command starts by putting the
 * Factory's Node folder first in PATH. The agent's self-check and the gates then agree.
 */
export function prependFactoryNode(
  command: string,
  nodeBin: string = dirname(process.execPath)
): string {
  return `export PATH='${nodeBin.replace(/'/g, `'\\''`)}'${delimiter}"$PATH"; ${command}`;
}

/** What the agent may reach on the network, in one line. */
function describeNetworkRule(productUrls: readonly string[]): string {
  if (!productUrls.length) return '- No network: curl, wget, ssh and the like are refused.';
  const base = productUrls[1] ? ` and $BASE_URL (${productUrls[1]})` : '';
  return `- Network: only the running product, with curl or wget: $API_URL (${productUrls[0] ?? ''})${base}. Any other host is refused.`;
}

/**
 * What the Factory's policy allows in the shell, said up front: an agent should not find it
 * out by trying (run-3: reviewers and executors lost turns on refused commands, cases 35, 40).
 */
/** The git commands that pass, as they are written (run-6: 62 refusals of unscoped git show/diff, 32 of commits). */
const GIT_RULE =
  '- git reads only your layer: from your layer directory `git diff main -- .`, `git diff --stat main -- .`, `git show <revision> -- .`, `git log --oneline -- .`. Never commit, merge, branch or stash: the Factory owns history.';
/** Paths that pass (run-6: 73 refusals of absolute paths outside the role\'s read scope). */
const PATH_RULE =
  "- Paths: write them relative to the repository or your layer (`src/app/…`, `../qa/…`); never look into another layer's `node_modules` or the Factory's own folders — what you may read is in your context.";

/** macOS has the BSD tools (run-8: 130 failed GNU-style sed commands; run-9: sed -i, rsvg-convert). */
const MACOS = 'darwin';
const BSD_RULE =
  "- The shell is macOS: `sed`, `grep`, `find` and `date` are the BSD ones, not GNU. Change a file with the Edit tool, never with `sed -i` (BSD needs `sed -i ''`, and its `a`/`i`/`c` commands and `\\n` in a replacement differ); `rsvg-convert` is not installed.";

/** What the operating system's own tools change for the agent: nothing on Linux. */
export function describePlatformRules(platform: NodeJS.Platform): string[] {
  return platform === MACOS ? [BSD_RULE] : [];
}

/** What no role may touch on the machine (S-1, S-3), told to every agent. */
const MACHINE_RULE =
  "- The machine is not yours: your environment carries only what the work needs, and nothing reads, prints or copies the machine's keys, tokens or history (the home folder, ~/.ssh, the keychain, `printenv` of secrets). `osascript`, `open`, `security`, `launchctl`, `defaults` and `sudo` are refused; npx runs only the packages installed in your layer and never downloads one; no pip or brew installs.";
/** For a role without the OS sandbox: code in the command line is refused (S-1). */
const INLINE_RULE =
  '- No inline code: your commands run without the OS sandbox, so `node -e`, `python3 -c`, `bash -c`, `python3 - <<EOF`, `eval` and a pipe into an interpreter are refused. Change a file with Write or Edit (not with a script), read JSON with `jq`, run tests and checks with the npm scripts or `npx playwright test`; a helper you need goes into a file of your layer, reviewed with your work. `cat > file <<EOF` writes a file and is fine.';

/** The rules of a role whose commands run without the OS sandbox (S-1); none for the others. */
export function describeSandboxRules(osSandbox: boolean): string[] {
  return osSandbox ? [] : [INLINE_RULE];
}

export function describeShellRules(
  role: AgentRole,
  readOnly: boolean,
  productUrls: readonly string[]
): string[] {
  const shell = readOnly
    ? `- Read-only (${role}): only reading programs — ${[...READ_ONLY_PROGRAMS].join(', ')} — joined with pipes, ;, && or ||; quotes and regex alternations (\`grep "a\\|b"\`) are fine. No output redirection (except to /dev/null), no \`sed -i\`, no \`find -exec/-delete\`, \`xargs\` only with a reading program, git only diff, log, show, status, ls-files, blame, grep.`
    : '- No package installs (the lock file is fixed), no git command that changes history (the Factory commits and merges), no recursive removal outside the repository.';
  return [
    "## Your shell (the Factory's policy)",
    "- You work in your copy of the product repository. Only the selected Factory references and your stack's read-only knowledge are available outside your layer; read full references only when needed. Run the checks with the product's npm scripts (`npm run check:conventions`, `npm run check:contract`, …) instead of looking for them.",
    shell,
    ...describePlatformRules(process.platform),
    "- Node: `node`, `npm` and `npx` already run on the Factory's Node 24 (it is first on PATH); never look for another version (nvm, ~/.nvm, volta).",
    GIT_RULE,
    PATH_RULE,
    describeNetworkRule(productUrls),
    MACHINE_RULE,
  ];
}

/** The origins of the running product, under both names of this machine. */
function listOrigins(text: string): string[] {
  try {
    const { origin } = new URL(text);
    return [
      origin,
      origin.replace('localhost', '127.0.0.1'),
      origin.replace('127.0.0.1', 'localhost'),
    ];
  } catch {
    return [];
  }
}

/** $API_URL and $BASE_URL replaced by the product's addresses. */
function expandProductUrls(word: string, productUrls: readonly string[]): string {
  return word.replace(
    /\$\{?(API_URL|BASE_URL)\}?/g,
    (_, name: string) => (name === 'API_URL' ? productUrls[0] : productUrls[1]) ?? ''
  );
}

/** The origin of an address (`localhost:3000/x` is http), or null when it is not one. */
function parseOrigin(target: string): string | null {
  try {
    return new URL(/^https?:/.test(target) ? target : `http://${target}`).origin;
  } catch {
    return null;
  }
}

/** Why one address may not be called: not a URL, or not the running product. */
function findTargetRefusal(
  target: string,
  origins: ReadonlySet<string>,
  productUrls: readonly string[]
): string | null {
  const origin = parseOrigin(target);
  if (origin === null) return `no network access: ${target}`;
  if (origins.has(origin)) return null;
  return `no network access: only the running product (${productUrls.join(', ')}), not ${origin}`;
}

/** Why one command may not reach the network, or null. */
function findCommandNetworkRefusal(
  words: readonly string[],
  origins: ReadonlySet<string>,
  productUrls: readonly string[]
): string | null {
  const { program } = findPathOperands(words);
  if (!NETWORK_PROGRAMS.has(program)) return null;
  if (!PRODUCT_CLIENTS.has(program) || origins.size === 0) return 'no network access';
  const at = words.findIndex(word => extractProgramName(word) === program);
  const targets = words
    .slice(at + 1)
    .map(word => expandProductUrls(word, productUrls))
    .filter(word => URL_LIKE.test(word));
  if (!targets.length)
    return 'no network access: curl only the running product ($API_URL, $BASE_URL)';
  const foreign = targets
    .map(target => findTargetRefusal(target, origins, productUrls))
    .find(Boolean);
  if (foreign) return foreign;
  return words.some(UPLOAD_FLAG) ? 'no network access: no uploads or config files with curl' : null;
}

/**
 * Why a command may not reach the network, or null. curl and wget may call the running
 * product (`productUrls`: API_URL, BASE_URL), as the QA agent's own instructions allow
 * (run-3: 26 refused probes of $API_URL/health); any other host, and every other program, is refused.
 */
export function findNetworkRefusal(script: string, productUrls: readonly string[]): string | null {
  const origins = new Set(productUrls.flatMap(listOrigins));
  const refusals = parseCommands(script).map(({ words }) =>
    findCommandNetworkRefusal(words, origins, productUrls)
  );
  return refusals.find(Boolean) ?? null;
}

// --- the machine and inline code (S-1) ---------------------------------------------------------

/** The words of the program a command runs, past `xargs`, `timeout 60` and the like. */
function findRunWords(words: readonly string[]): readonly string[] {
  let rest = words.slice(findProgramIndex(words));
  while (WRAPPERS.has(extractProgramName(rest[0] ?? ''))) {
    const next = rest
      .slice(1)
      .findIndex(word => !word.startsWith('-') && !/^\d+(?:\.\d+)?[smhd]?$/.test(word));
    if (next < 0) return [];
    rest = rest.slice(next + 1);
  }
  return rest;
}

/** Why a command may not act on the machine (an app, the keychain, a service), or null. */
export function findMachineRefusal(script: string): string | null {
  for (const { words } of parseCommands(script)) {
    const program = extractProgramName(findRunWords(words)[0] ?? '');
    if (MACHINE_PROGRAMS.has(program))
      return `${program} acts on the machine, not on the repository: no role runs it`;
  }
  return null;
}

/** Whether an interpreter's command runs code the policy cannot read: a flag, stdin, a heredoc. */
function runsInlineCode(command: ShellCommand): boolean {
  const run = findRunWords(command.words);
  const program = extractProgramName(run[0] ?? '');
  if (!INTERPRETERS.has(program)) return program === 'eval';
  const args = run.slice(1);
  if (args.some(word => CODE_FLAG.test(word) || SCRIPT_FLAG.test(word) || word === '-'))
    return true;
  const script = args.find(word => !word.startsWith('-'));
  return script === undefined && command.reads.length > 0;
}

/**
 * Whether a script runs code the policy cannot read (S-1): `node -e`, `python3 -c`, `bash -c`,
 * `python3 - <<EOF`, `node < x`, `eval`, or a pipe into an interpreter that names no script.
 * `script` has its here-document bodies removed already; `cat > f <<EOF` writes a file and passes.
 */
export function findInlineCode(script: string): boolean {
  if (PIPE_INTO_INTERPRETER.test(stripQuotedText(script))) return true;
  return parseCommands(script).some(runsInlineCode);
}

// --- read-only roles ---------------------------------------------------------------------------

/** One rule of a read-only shell: why a command breaks it, or null. */
type ReadOnlyRule = (words: readonly string[], program: string) => string | null;

/** The program `xargs` runs (echo when none is named). */
function findXargsProgram(words: readonly string[]): string {
  const at = words.findIndex(word => extractProgramName(word) === 'xargs');
  const named = words.slice(at + 1).find(word => !word.startsWith('-'));
  return named ? extractProgramName(named) : 'echo';
}

const READ_ONLY_RULES: readonly ReadOnlyRule[] = [
  (_, program) => (READ_ONLY_PROGRAMS.has(program) ? null : `${program} is not a reading command`),
  (words, program) => {
    if (program !== 'git') return null;
    const from = Math.max(
      0,
      words.findIndex(word => extractProgramName(word) === program)
    );
    return READ_ONLY_GIT.test(words.slice(from).join(' '))
      ? null
      : 'only git diff, log, show, status';
  },
  (words, program) => {
    if (program !== 'xargs') return null;
    const runs = findXargsProgram(words);
    return READ_ONLY_PROGRAMS.has(runs) && runs !== 'xargs'
      ? null
      : `xargs ${runs} is not a reading command`;
  },
  (words, program) =>
    program === 'sed' && words.some(word => /^-i/.test(word) || word === '--in-place')
      ? 'no sed -i'
      : null,
  (words, program) =>
    program === 'find' && words.some(word => ['-delete', '-exec', '-execdir'].includes(word))
      ? 'no find -delete or -exec'
      : null,
];

/** Shell words that run nothing themselves: a loop's or a branch's frame around commands. */
const FRAME_ONLY: ReadonlySet<string> = new Set(['for', 'done', 'fi', 'esac', 'case', 'select']);
/** Shell words a command may follow: `do cat $f`, `then grep …`, `while read line`. */
const LEADING_KEYWORDS: ReadonlySet<string> = new Set([
  'do',
  'then',
  'else',
  'elif',
  'while',
  'until',
  'if',
  '!',
]);

/**
 * The command a reviewer's loop or branch runs, without its frame (run-6: 16 refusals of
 * `for f in …; do cat "$f"; done`); null for a frame that runs nothing.
 */
function stripShellFrame(words: readonly string[]): readonly string[] | null {
  if (FRAME_ONLY.has(words[0] ?? '')) return null;
  let start = 0;
  while (LEADING_KEYWORDS.has(words[start] ?? '')) start++;
  return start < words.length ? words.slice(start) : null;
}

/** Why a script breaks the read-only shell, or null. Quotes are respected (run-3, case 35). */
function findReadOnlyRefusal(script: string): string | null {
  if (/(^|[^0-9&>])>(?!&|\s*\/dev\/null)/.test(stripQuotedText(script)))
    return 'no output redirection';
  for (const command of parseCommands(script)) {
    const words = stripShellFrame(command.words);
    if (!words) continue;
    const { program } = findPathOperands(words);
    const broken = program ? READ_ONLY_RULES.map(rule => rule(words, program)).find(Boolean) : null;
    if (broken) return broken;
  }
  return null;
}

// --- the policy --------------------------------------------------------------------------------

export interface ToolPolicyOptions {
  readonly role: AgentRole;
  readonly tools: ReadonlySet<string>;
  readonly root: string;
  readonly writeRoots: readonly string[];
  /** Product layer, approved artifacts and task references; omitted only by legacy callers. */
  readonly readRoots?: readonly string[];
  readonly protectedPaths?: readonly string[];
  readonly cwd?: string;
  readonly qaProjects?: readonly string[];
  /** Scripts of the stack profile a role may run with node although they live in the Factory. */
  readonly executables?: readonly string[];
  /** The running product the role may call with curl (QA: API_URL, BASE_URL); empty: no network. */
  readonly productUrls?: readonly string[];
  /**
   * Whether the role's commands run in the OS sandbox (default true). Without it (QA, which
   * launches Chromium) the policy is the only guard, so code it cannot read is refused (S-1).
   */
  readonly osSandbox?: boolean;
}

/** Checks a role's tool calls; follows the shell's directory across commands. */
class ToolPolicy {
  private readonly options: ToolPolicyOptions;
  private readonly writeRoots: readonly string[];
  private readonly executables: ReadonlySet<string>;
  private readonly productUrls: readonly string[];
  /** The directory the agent's shell is in after its last command. */
  private shellDir: string;

  constructor(options: ToolPolicyOptions) {
    this.options = options;
    this.writeRoots = options.writeRoots.map(dir => resolve(options.root, dir));
    this.executables = new Set((options.executables ?? []).map(file => resolve(file)));
    this.productUrls = options.productUrls ?? [];
    this.shellDir = options.cwd ?? options.root;
  }

  /** The reason a tool call is refused, or null. */
  check(toolName: string, input: Record<string, unknown>, cwd?: string): string | null {
    const { role, tools } = this.options;
    if (toolName === 'AskUserQuestion')
      return `${POLICY} nobody answers in the session. Put your questions into the result: status "needs_input" and a "questions" list; the person answers them and you continue.`;
    if (!tools.has(toolName)) return `${POLICY} ${toolName} is not a tool of ${role}`;
    if (toolName === 'Bash' && input['run_in_background'] === true)
      return `${POLICY} ${BACKGROUND_REFUSAL}`;
    const refusal = this.findInputRefusal(toolName, input, cwd);
    if (refusal) return refusal;
    const command = input['command'];
    return toolName === 'Bash' && typeof command === 'string'
      ? this.findShellRefusal(command, cwd)
      : null;
  }

  private findInputRefusal(
    toolName: string,
    input: Record<string, unknown>,
    cwd?: string
  ): string | null {
    const here = cwd ?? this.options.cwd ?? this.root;
    const target = input['file_path'] ?? input['notebook_path'] ?? input['path'];
    const refusal =
      typeof target === 'string' ? this.findFileRefusal(toolName, target, here) : null;
    const search = refusal ?? this.findSearchRefusal(toolName, input, here);
    return search;
  }

  private get root(): string {
    return canonicalPath(this.options.root);
  }

  private describeOutside(value: string): string {
    return `${POLICY} ${value} is outside the product repository; everything you need is in it or in your context`;
  }

  private findSearchRefusal(
    tool: string,
    input: Record<string, unknown>,
    here: string
  ): string | null {
    if (tool !== 'Glob' && tool !== 'Grep') return null;
    const target = input['path'];
    const root = typeof target === 'string' ? resolve(here, target) : here;
    const refusal = this.findFileRefusal(tool, root);
    if (refusal) return refusal;
    if (tool !== 'Glob' || typeof input['pattern'] !== 'string') return null;
    const prefix = input['pattern'].split(/[*?{[]/)[0] || '.';
    return this.findFileRefusal(tool, resolveProductPath(this.root, root, prefix));
  }

  private findFileRefusal(toolName: string, target: string, cwd?: string): string | null {
    const here = cwd ?? this.options.cwd ?? this.root;
    const path = this.options.cwd
      ? resolveProductPath(this.root, here, target)
      : canonicalPath(resolve(here, target));
    return FILE_WRITE_TOOLS.has(toolName)
      ? this.findWriteRefusal(path, target)
      : this.findReadRefusal(path, target);
  }

  private findWriteRefusal(path: string, target: string): string | null {
    if ((this.options.protectedPaths ?? []).some(dir => isWithin(path, canonicalPath(dir))))
      return `${POLICY} protected configuration or generated code: ${target}`;
    if (!isWithin(path, this.root)) return this.describeOutside(target);
    if (this.writeRoots.some(dir => isWithin(path, canonicalPath(dir)))) return null;
    return `${POLICY} ${this.options.role} may change only ${this.options.writeRoots.join(', ') || 'nothing'}`;
  }

  private findReadRefusal(path: string, target: string): string | null {
    const reads = this.options.readRoots ?? [this.root];
    if (reads.some(dir => isWithin(path, canonicalPath(dir)))) return null;
    return `${POLICY} ${target} is outside this role's read scope; use its layer and approved references`;
  }

  private findQaRefusal(script: string): string | null {
    if (this.options.qaProjects?.length !== 1) return null;
    const allowed = this.options.qaProjects[0] ?? '';
    return (
      parseCommands(script)
        .map(({ words }) => this.findQaCommandRefusal(words, allowed))
        .find(Boolean) ?? null
    );
  }

  private findQaCommandRefusal(words: readonly string[], allowed: string): string | null {
    const joined = words.join(' ');
    const projects = [...joined.matchAll(/--project(?:=|\s+)([^\s]+)/g)].map(match => match[1]);
    const playwright = /\bplaywright\s+test\b/.test(joined);
    const wrongProject = projects.some(project => project !== allowed);
    const broadScript = /\bnpm\s+(?:test|run\s+test)(?:\s|$)/.test(joined);
    const otherScript = new RegExp(`\\btest:${allowed === 'api' ? 'e2e' : 'api'}\\b`).test(joined);
    return wrongProject || otherScript || (playwright && projects.length === 0) || broadScript
      ? `${POLICY} this QA task runs only the ${allowed} project; use --project=${allowed} or npm run test:${allowed}`
      : null;
  }

  private findShellRefusal(command: string, cwd?: string): string | null {
    const script = removeHeredocs(command);
    const rule = this.findShellRuleRefusal(script);
    if (rule) return rule;
    const start = cwd && cwd !== this.root && isInside(cwd, this.root) ? cwd : this.shellDir;
    const walked = this.walkCommands(script, start);
    if (walked.refusal) return walked.refusal;
    const readOnly = this.writeRoots.length === 0 ? findReadOnlyRefusal(script) : null;
    if (readOnly) return `${POLICY} ${this.options.role} is read-only: ${readOnly}`;
    if (isInside(walked.here, this.root)) this.shellDir = walked.here;
    return null;
  }

  private findShellRuleRefusal(script: string): string | null {
    const qa = this.findQaRefusal(script);
    if (qa) return qa;
    const forbidden = FORBIDDEN_COMMANDS.find(([pattern]) => pattern.test(script));
    if (forbidden) return `${POLICY} ${forbidden[1]}`;
    const network = findNetworkRefusal(script, this.productUrls);
    if (network) return `${POLICY} ${network}`;
    const machine = findMachineRefusal(script);
    if (machine) return `${POLICY} ${machine}`;
    if (this.options.osSandbox === false && findInlineCode(script))
      return `${POLICY} ${INLINE_REFUSAL}`;
    return null;
  }

  /** Follows each command's directory; file, git and project checks share the same scope. */
  private walkCommands(script: string, start: string): { here: string; refusal: string | null } {
    let here = start;
    for (const command of parseCommands(script)) {
      const step = this.checkCommand(command, here);
      if (step.refusal) return step;
      here = step.here;
    }
    return { here, refusal: null };
  }

  private checkCommand(
    command: ShellCommand,
    here: string
  ): { here: string; refusal: string | null } {
    const { words, redirects, reads } = command;
    const { program, operands } = findPathOperands(words);
    const scoped = this.options.readRoots ? this.findScopedCommandRefusal(command, here) : null;
    if (scoped) return { here, refusal: scoped };
    const named = program === 'cd' ? [] : operands;
    const paths = [...redirects, ...reads, ...named];
    const refusal = paths.map(value => this.findPathRefusal(value, program, here)).find(Boolean);
    if (refusal) return { here, refusal };
    return program === 'cd'
      ? this.changeDirectory(operands[0] ?? HOME, here)
      : { here, refusal: null };
  }

  private findScopedCommandRefusal(command: ShellCommand, here: string): string | null {
    const redirected = command.redirects
      .filter(value => !isInTemp(resolve(here, value)) || isInside(resolve(here, value), this.root))
      .map(value => this.findFileRefusal('Write', value, here))
      .find(Boolean);
    if (redirected) return redirected;
    const { program } = findPathOperands(command.words);
    return program === 'git'
      ? this.findScopedGitRefusal(command.words.slice(findProgramIndex(command.words)), here)
      : null;
  }

  private findScopedGitRefusal(words: readonly string[], here: string): string | null {
    const verb = words[1] ?? '';
    if (!['diff', 'log', 'show', 'status', 'ls-files', 'blame', 'grep', 'rev-parse'].includes(verb))
      return `${POLICY} use git only to read scoped product changes`;
    if (['diff', 'show', 'grep'].includes(verb) && !words.includes('--'))
      return `${POLICY} scope git ${verb} with -- . from your layer directory`;
    if (words.some(word => word.startsWith(':') || word.includes(':(')))
      return `${POLICY} git pathspec magic is outside the scoped view`;
    for (const word of words.filter(value => /^[^:]+:.+/.test(value))) {
      const refusal = this.findFileRefusal(
        'Read',
        resolve(this.root, word.slice(word.indexOf(':') + 1)),
        here
      );
      if (refusal) return refusal;
    }
    return null;
  }

  /** Where `cd` goes, or why it may not. */
  private changeDirectory(to: string, here: string): { here: string; refusal: string | null } {
    if (to === '-') return { here, refusal: null };
    if (to.startsWith('~') || to.includes('$HOME'))
      return { here, refusal: `${POLICY} ${to} is outside the product repository` };
    const next = resolve(here, to);
    if (this.options.readRoots && (!isInTemp(next) || isInside(next, this.root))) {
      const refusal = this.findFileRefusal('Read', next);
      if (refusal) return { here, refusal };
    } else if (!isInside(next, this.root) && !isInTemp(next))
      return { here, refusal: this.describeOutside(to) };
    return { here: next, refusal: null };
  }

  /** Why a path a command names is out of bounds, or null. */
  private findPathRefusal(value: string, program: string, here: string): string | null {
    if (!isPathLike(value)) return null;
    if (isHomePath(value)) return `${POLICY} ${value} is outside the product repository`;
    if (this.options.readRoots) return this.findScopedPathRefusal(value, program, here);
    if (!value.startsWith('/') && !value.split('/').includes('..')) return null;
    const path = resolve(here, value);
    if (isInTemp(path) || isInside(path, this.root)) return null;
    return program === 'node' && this.executables.has(path) ? null : this.describeOutside(value);
  }

  private findScopedPathRefusal(value: string, program: string, here: string): string | null {
    const path = canonicalPath(resolve(here, value));
    if (isInTemp(path) && !isInside(path, this.root)) return null;
    if (program === 'node' && this.executables.has(path)) return null;
    return this.findFileRefusal('Read', resolveProductPath(this.root, here, value));
  }
}

/**
 * The Factory's policy for one role in one copy of the repository: which tools,
 * which paths, which shell commands. Returns the reason of a refusal, or null.
 * `executables`: scripts of the stack profile (scaffold CLI, convention checks)
 * a role may run with node although they live in the Factory, not the repository.
 * The shell's directory is followed across commands (`cd backend`, then `../docs`).
 */
export function createToolPolicy(
  options: ToolPolicyOptions
): (toolName: string, input: Record<string, unknown>, cwd?: string) => string | null {
  const policy = new ToolPolicy(options);
  return (toolName, input, cwd) => policy.check(toolName, input, cwd);
}
