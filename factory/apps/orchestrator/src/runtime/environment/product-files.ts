// What the product repository's files say about its environment: the database URL, a .env file
// and the docker compose project name.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

/** A database URL of the product (.env: DATABASE_URL). */
export interface DatabaseUrl {
  readonly host: string;
  readonly port: number;
  readonly user: string;
  readonly database: string;
}

const POSTGRES_PORT = 5432;
const POSTGRES_USER = 'postgres';
const ENV_LINE = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/;
const QUOTED = /^(['"])(.*)\1$/;
const COMPOSE_FILES = ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml'];
const COMPOSE_NAME = /^name:\s*['"]?([\w.-]+)/m;

export function parseDatabaseUrl(url: string | undefined): DatabaseUrl | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
    if (!database) return null;
    return {
      host: parsed.hostname,
      port: Number(parsed.port || POSTGRES_PORT),
      user: decodeURIComponent(parsed.username || POSTGRES_USER),
      database,
    };
  } catch {
    return null;
  }
}

/** KEY=value lines of a .env file. */
export function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  const pairs = readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .map(line => ENV_LINE.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match): [string, string] => [match[1] ?? '', (match[2] ?? '').replace(QUOTED, '$2')]);
  return Object.fromEntries(pairs);
}

/**
 * Settings of the product's installation that black-box tests need (run-4, case 26): the first
 * admin B-01 installs signs in with them. Read from the backend's .env (else its example), so a
 * test never writes them in; the variables already set win. The currency and every other product
 * value come from the product's variables (qa/support/product.ts), not from the installation.
 */
export const INSTALLATION_SETTINGS = ['ADMIN_EMAIL', 'ADMIN_PASSWORD'] as const;

/** The first admin's address when the product's example names none. */
const DEFAULT_ADMIN_EMAIL = 'admin@example.com';
/** Random characters of a generated password; with its fixed part it is 14 characters (DEF-ACC-02: 8–16). */
const PASSWORD_RANDOM_BYTES = 4;

/** A setting the example writes, even as a comment (`# ADMIN_EMAIL=admin@hotel.example`). */
function readMentionedSetting(text: string, name: string): string | null {
  const line = new RegExp(`^\\s*#?\\s*${name}\\s*=\\s*(\\S*)`, 'm').exec(text);
  return line ? (line[1] ?? '') : null;
}

/** A password DEF-ACC-02 accepts: an uppercase and a lowercase letter, a digit and a special character. */
function generateAdminPassword(): string {
  return `Adm${randomBytes(PASSWORD_RANDOM_BYTES).toString('hex')}!z9`;
}

/**
 * The installation settings the product asks for (its .env.example names them, as a comment too)
 * and .env lacks: the Factory installs the product, so it chooses them — the example's address,
 * a generated password (run-6, B-02: no first admin, QA stopped).
 */
export function proposeInstallationSettings(
  exampleFile: string,
  current: Readonly<Record<string, string>>
): Record<string, string> {
  if (!existsSync(exampleFile)) return {};
  const example = readFileSync(exampleFile, 'utf8');
  const email = readMentionedSetting(example, 'ADMIN_EMAIL');
  const password = readMentionedSetting(example, 'ADMIN_PASSWORD');
  return {
    ...(email !== null && !current['ADMIN_EMAIL']
      ? { ADMIN_EMAIL: email.includes('@') ? email : DEFAULT_ADMIN_EMAIL }
      : {}),
    ...(password !== null && !current['ADMIN_PASSWORD']
      ? { ADMIN_PASSWORD: generateAdminPassword() }
      : {}),
  };
}

export function readInstallationSettings(backendRoot: string): Record<string, string> {
  const current = readEnvFile(join(backendRoot, '.env'));
  const example = readEnvFile(join(backendRoot, '.env.example'));
  return Object.fromEntries(
    INSTALLATION_SETTINGS.map(name => [name, current[name] ?? example[name]]).filter(
      (entry): entry is [string, string] => Boolean(entry[1])
    )
  );
}

/** docker compose project name of a folder: `name:` in docker-compose.yml, else the folder name. */
export function readComposeProject(dir: string): string {
  const file = COMPOSE_FILES.map(name => join(dir, name)).find(existsSync);
  const named = file ? COMPOSE_NAME.exec(readFileSync(file, 'utf8'))?.[1] : undefined;
  return (named ?? basename(dir)).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
}
