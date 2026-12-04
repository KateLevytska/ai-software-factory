// What an installation needs besides the schema: a first account, reference data.
//   npm run setup
// The Factory's Product preview runs it after every `npm run migrate`, so each step creates only
// what is missing and is safe to run again. A task whose acceptance criteria name such data (the
// first admin of an installation) adds its step to SETUP_STEPS; its settings come from core/config.ts.
import type { Kysely } from 'kysely';
import { loadConfig } from '../src/core/config.ts';
import { createDb } from '../src/core/db.ts';
import type { Database } from '../src/core/db-schema.ts';

type SetupStep = (db: Kysely<Database>) => Promise<void>;

const SETUP_STEPS: readonly SetupStep[] = [];

const db = createDb(loadConfig().databaseUrl);
try {
  for (const runStep of SETUP_STEPS) await runStep(db);
  process.stdout.write(`setup: ${SETUP_STEPS.length} step(s) done\n`);
} finally {
  await db.destroy();
}
