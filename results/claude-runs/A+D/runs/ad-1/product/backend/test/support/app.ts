// Test helpers: the real app on the test database with a fixed clock, and data
// created through the API so every test owns its rows (BE-TEST-05, BE-TEST-06).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.ts';
import { createFixedClock } from '../../src/core/clock.ts';
import { loadConfig, testDatabaseUrl } from '../../src/core/config.ts';
import { createDb } from '../../src/core/db.ts';
import type { Deps } from '../../src/core/deps.ts';

/** "Now" of every test unless it sets its own: stays below are relative to its date. */
export const NOW = '2027-03-01T10:00:00Z';
export const TODAY = '2027-03-01';

export interface TestAppOptions {
  readonly now?: string;
  readonly resolveShortLink?: Deps['resolveShortLink'];
}

export async function testApp(options: TestAppOptions = {}): Promise<FastifyInstance> {
  const base = loadConfig({
    ...process.env,
    DATABASE_URL: testDatabaseUrl(),
    TOKEN_SECRET: 'test-secret',
  });
  const config = {
    ...base,
    enableTestSupport: true,
    logLevel: 'silent',
    outboxIntervalMs: 0,
    publicUrl: 'http://api.test',
    storageDir: mkdtempSync(join(tmpdir(), 'yc-files-')),
  };
  const db = createDb(config.databaseUrl);
  const app = await buildApp({
    config,
    db,
    clock: createFixedClock(new Date(options.now ?? NOW)),
    resolveShortLink: options.resolveShortLink ?? (async () => null),
  });
  onTestFinished(async () => {
    await app.close();
    await db.destroy();
  });
  return app;
}
