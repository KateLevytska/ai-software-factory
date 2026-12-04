// The only reader of the environment (BE-SEC-03). A local .env is loaded when
// present; variables already set in the environment win.
import { existsSync } from 'node:fs';
import { PRODUCT_CONFIG } from './product.config.ts';

export interface Config {
  readonly databaseUrl: string;
  readonly tokenSecret: string;
  /** IANA zone of the hotel: "today" and lead times are computed in it (BKG-INV-004). */
  readonly hotelZone: string;
  /** The owner's currency (product.variables.yaml → identity.currency, DEF-PRC-01). */
  readonly currency: string;
  /** BKG-INV-003 settings of the product (its variables: domain.stay). */
  readonly maxAdvanceDays: number;
  readonly maxNights: number;
  /** Registers the /test/* routes (tests and QA only). */
  readonly enableTestSupport: boolean;
  readonly corsOrigin: string;
  /** The folder of the local disk behind the file storage (photos); an S3 bucket replaces it later. */
  readonly filesDir: string;
  readonly port: number;
  readonly logLevel: string;
  /**
   * Addresses of the reverse proxies in front of the API (DEF-SEC-01): only their X-Forwarded-For is
   * read for the client's IP. Empty: the API is reached directly and the connection's address is it.
   */
  readonly trustedProxies: readonly string[];
  /** The API runs in production: the test routes are refused and HSTS is sent. */
  readonly production: boolean;
  /** How long an access token is valid (DEF-SEC-03); the client refreshes it before. */
  readonly accessTokenSeconds: number;
  /** How long a session lives after its last refresh. */
  readonly sessionDays: number;
  /** The first admin of an installation (`scripts/setup.ts`); unset where an admin exists already. */
  readonly adminEmail: string | undefined;
  readonly adminPassword: string | undefined;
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
  const enabled = env['ENABLE_TEST_SUPPORT'] === '1';
  if (enabled && production)
    throw new Error('ENABLE_TEST_SUPPORT is for tests and QA: unset it in production');
  return enabled;
}

/** What the API runs with when the environment does not say (BE-CQ-11: named, not inline). */
const DEFAULTS = {
  hotelZone: 'Europe/Kyiv',
  corsOrigin: 'http://localhost:4200',
  filesDir: './files',
  port: 3000,
  logLevel: 'info',
  accessTokenSeconds: 900,
  sessionDays: 7,
} as const;

const readNumber = (env: NodeJS.ProcessEnv, name: string, fallback: number): number =>
  Number(env[name] ?? fallback);

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (env === process.env && existsSync('.env')) process.loadEnvFile('.env');
  const production = env['NODE_ENV'] === PRODUCTION;
  return {
    databaseUrl: readRequired(env, 'DATABASE_URL'),
    tokenSecret: readTokenSecret(env, production),
    hotelZone: env['HOTEL_ZONE'] ?? DEFAULTS.hotelZone,
    currency: PRODUCT_CONFIG.identity.currency,
    maxAdvanceDays: PRODUCT_CONFIG.domain.stay.windowDays,
    maxNights: PRODUCT_CONFIG.domain.stay.maxNights,
    enableTestSupport: readTestSupport(env, production),
    corsOrigin: env['CORS_ORIGIN'] ?? DEFAULTS.corsOrigin,
    filesDir: env['FILES_DIR'] ?? DEFAULTS.filesDir,
    port: readNumber(env, 'PORT', DEFAULTS.port),
    logLevel: env['LOG_LEVEL'] ?? DEFAULTS.logLevel,
    trustedProxies: readList(env, 'TRUSTED_PROXIES'),
    production,
    accessTokenSeconds: DEFAULTS.accessTokenSeconds,
    sessionDays: DEFAULTS.sessionDays,
    adminEmail: env['ADMIN_EMAIL'],
    adminPassword: env['ADMIN_PASSWORD'],
  };
}

/** The test database, for the suite's own setup. */
export function testDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (env === process.env && existsSync('.env')) process.loadEnvFile('.env');
  return readRequired(env, 'TEST_DATABASE_URL');
}
