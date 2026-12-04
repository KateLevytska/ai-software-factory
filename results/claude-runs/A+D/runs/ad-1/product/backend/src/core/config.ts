// The only reader of the environment (BE-SEC-03). A local .env is loaded when
// present; variables already set in the environment win.
import { existsSync } from 'node:fs';

export interface Config {
  readonly databaseUrl: string;
  readonly tokenSecret: string;
  /** Where a browser reaches the API: photo URLs are built on it (`<publicUrl>/files/<key>`). */
  readonly publicUrl: string;
  /** The folder of the local-disk file storage (photos), until an S3 bucket replaces it. */
  readonly storageDir: string;
  /** How often the outbox worker delivers booking events; 0 keeps it stopped (tests run it by hand). */
  readonly outboxIntervalMs: number;
  /** The first admin of an installation (`npm run setup`); the password follows BKG-AUTH-003. */
  readonly adminEmail: string | null;
  readonly adminPassword: string | null;
  /** `npm run setup` adds demo hotels, rooms, a receptionist and a customer. */
  readonly seedDemoData: boolean;
  /** The password of the demo accounts (BKG-AUTH-003 applies). */
  readonly demoPassword: string | null;
  /** Registers the /test/* routes (tests and QA only). */
  readonly enableTestSupport: boolean;
  readonly corsOrigin: string;
  readonly port: number;
  readonly logLevel: string;
  /**
   * Addresses of the reverse proxies in front of the API (DEF-SEC-01): only their X-Forwarded-For is
   * read for the client's IP. Empty: the API is reached directly and the connection's address is it.
   */
  readonly trustedProxies: readonly string[];
  /** The API runs in production: the test routes are refused and HSTS is sent. */
  readonly production: boolean;
}

function readRequired(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} is not set (see .env.example)`);
  return value;
}

/** A token secret this short, or the example's, would let anyone sign tokens (DEF-SEC-05). */
const MIN_SECRET_LENGTH = 32;
/** The public placeholder of `.env.example`: refused in production, so it is no secret (BE-SEC-01). */
const ENV_EXAMPLE_PLACEHOLDER = 'dev-only-change-me';
const PRODUCTION = 'production';
const SWITCHED_ON = '1';

/** The token secret: long enough, and never the example's value in production. */
function readTokenSecret(env: NodeJS.ProcessEnv, production: boolean): string {
  const secret = readRequired(env, 'TOKEN_SECRET');
  if (production && (secret === ENV_EXAMPLE_PLACEHOLDER || secret.length < MIN_SECRET_LENGTH))
    throw new Error(
      `TOKEN_SECRET must be a random value of at least ${MIN_SECRET_LENGTH} characters in production`
    );
  return secret;
}

/** A comma-separated list of the environment; empty when it is not set. */
const readList = (env: NodeJS.ProcessEnv, name: string): string[] =>
  (env[name] ?? '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

/** The test routes are for tests and QA: a production API with them set does not start. */
function readTestSupport(env: NodeJS.ProcessEnv, production: boolean): boolean {
  const enabled = env['ENABLE_TEST_SUPPORT'] === SWITCHED_ON;
  if (enabled && production)
    throw new Error('ENABLE_TEST_SUPPORT is for tests and QA: unset it in production');
  return enabled;
}

/** What the API runs with when the environment does not say (BE-CQ-11: named, not inline). */
const DEFAULTS = {
  corsOrigin: 'http://localhost:4200',
  port: 3000,
  logLevel: 'info',
  storageDir: 'storage',
  outboxIntervalMs: 1000,
} as const;

const readNumber = (env: NodeJS.ProcessEnv, name: string, fallback: number): number =>
  Number(env[name] ?? fallback);

/** What `npm run setup` creates: the first admin and the demo data. */
function readSetupSettings(
  env: NodeJS.ProcessEnv
): Pick<Config, 'adminEmail' | 'adminPassword' | 'seedDemoData' | 'demoPassword'> {
  return {
    adminEmail: env['ADMIN_EMAIL'] ?? null,
    adminPassword: env['ADMIN_PASSWORD'] ?? null,
    seedDemoData: env['SEED_DEMO_DATA'] === SWITCHED_ON,
    demoPassword: env['DEMO_PASSWORD'] ?? null,
  };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (env === process.env && existsSync('.env')) process.loadEnvFile('.env');
  const production = env['NODE_ENV'] === PRODUCTION;
  const port = readNumber(env, 'PORT', DEFAULTS.port);
  return {
    databaseUrl: readRequired(env, 'DATABASE_URL'),
    tokenSecret: readTokenSecret(env, production),
    publicUrl: env['PUBLIC_URL'] ?? `http://localhost:${port}`,
    storageDir: env['STORAGE_DIR'] ?? DEFAULTS.storageDir,
    outboxIntervalMs: readNumber(env, 'OUTBOX_INTERVAL_MS', DEFAULTS.outboxIntervalMs),
    ...readSetupSettings(env),
    enableTestSupport: readTestSupport(env, production),
    corsOrigin: env['CORS_ORIGIN'] ?? DEFAULTS.corsOrigin,
    port,
    logLevel: env['LOG_LEVEL'] ?? DEFAULTS.logLevel,
    trustedProxies: readList(env, 'TRUSTED_PROXIES'),
    production,
  };
}

/** The test database, for the suite's own setup. */
export function testDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (env === process.env && existsSync('.env')) process.loadEnvFile('.env');
  return readRequired(env, 'TEST_DATABASE_URL');
}
