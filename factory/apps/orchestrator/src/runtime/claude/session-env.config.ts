// What of the machine an agent's session may see (S-3, security audit 25.11): the environment
// variables its tools need and none of the secrets a terminal holds (GH_TOKEN, AWS_*, tokens
// of other services), and the folders of the home folder where those secrets live.

import { INSTALLATION_SETTINGS } from '../environment/product-files.ts';

/** Variables a session takes from the orchestrator's environment by their exact name. */
export const SESSION_ENV_NAMES: ReadonlySet<string> = new Set([
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'TMPDIR',
  'TMP',
  'TEMP',
  'LANG',
  'TERM',
  'COLORTERM',
  'TZ',
  '__CF_USER_TEXT_ENCODING',
  // The running product and the product's own settings (QA, backend tests).
  'API_URL',
  'BASE_URL',
  'DATABASE_URL',
  'TEST_DATABASE_URL',
  'HOTEL_ZONE',
  // Certificates and a proxy of the machine: Claude Code reaches its provider through them.
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  'NODE_EXTRA_CA_CERTS',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'http_proxy',
  'https_proxy',
  'no_proxy',
  'DOCKER_HOST',
  'DOCKER_CONTEXT',
]);

/** Variables a session takes by their prefix: locale, Claude Code, the Factory, Playwright, Node. */
export const SESSION_ENV_PREFIXES: readonly string[] = [
  'LC_',
  'XDG_',
  'CLAUDE_',
  'ANTHROPIC_',
  'FACTORY_',
  'PLAYWRIGHT_',
  'NODE_',
];

/** A name that says it holds a secret is left out even when its prefix passes. */
export const SECRET_NAME = /TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|PRIVATE|CREDENTIAL/i;

/**
 * The product's installation settings: the first admin QA signs in as (run-4, case 26). The
 * Factory installed the product and chose them, so they are the product's test data, not a secret
 * of the machine (run-12, B-07: S-3 left ADMIN_PASSWORD out by its name and QA could not run).
 */
export const INSTALLATION_ENV_NAMES: ReadonlySet<string> = new Set(INSTALLATION_SETTINGS);

/** The secrets Claude Code itself signs in with: the session cannot start without them. */
export const PROVIDER_SECRETS: ReadonlySet<string> = new Set([
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'CLAUDE_CODE_OAUTH_TOKEN',
]);

/**
 * Set in every session: npx never downloads a package that is not installed (without a terminal
 * it would answer its own "Ok to proceed?" with yes) — dependencies are fixed by the lock file.
 */
export const SESSION_ENV_FIXED: Readonly<Record<string, string>> = {
  npm_config_yes: 'false',
};

/** Folders and files of the home folder no sandboxed command may read: keys, tokens, history. */
export const SECRET_HOME_PATHS: readonly string[] = [
  '.ssh',
  '.aws',
  '.azure',
  '.gnupg',
  '.kube',
  '.netrc',
  '.git-credentials',
  '.config/gh',
  '.config/gcloud',
  '.zsh_history',
  '.bash_history',
  'Library/Keychains',
];
