// What an installation needs besides the schema: a first account, reference data.
//   npm run setup
// The Factory's Product preview runs it after every `npm run migrate`, so each step creates only
// what is missing and is safe to run again. A task whose acceptance criteria name such data (the
// first admin of an installation) adds its step to SETUP_STEPS; its settings come from core/config.ts.
import type { Kysely } from 'kysely';
import { systemClock } from '../src/core/clock.ts';
import { loadConfig } from '../src/core/config.ts';
import { createDb } from '../src/core/db.ts';
import type { Database } from '../src/core/db-schema.ts';
import { createFirstAdmin } from '../src/core/setup-admin.ts';
import { runTransaction } from '../src/core/transactions.ts';

type SetupStep = (db: Kysely<Database>) => Promise<void>;

const config = loadConfig();

/** UC-5: the first ACTIVE admin from ADMIN_EMAIL and ADMIN_PASSWORD, when there is none. */
const createAdmin: SetupStep = async db => {
  // runTransaction: an e-mail that is taken by another account is a Conflict in words, not PostgreSQL's error.
  const outcome = await runTransaction(db, trx =>
    createFirstAdmin(trx, config, systemClock.realNow())
  );
  process.stdout.write(`setup: first admin ${outcome}\n`);
};

const SETUP_STEPS: readonly SetupStep[] = [createAdmin];

const db = createDb(config.databaseUrl);
try {
  for (const runStep of SETUP_STEPS) await runStep(db);
  process.stdout.write(`setup: ${SETUP_STEPS.length} step(s) done\n`);
} finally {
  await db.destroy();
}
