import { loadConfig } from './core/config.ts';
import { createDb, migrateToLatest } from './core/db.ts';
import { LogMailer } from './core/mail.ts';
import { LocalDiskStorage } from './core/storage.ts';
import { buildApp } from './app.ts';
import { ensureFirstAdmin } from './setup.ts';

const config = loadConfig();
const db = createDb(config.databaseUrl);
await migrateToLatest(db);

const app = await buildApp(
  {
    db,
    mailer: new LogMailer(config.mailLogFile),
    storage: new LocalDiskStorage(config.uploadsDir),
    clock: () => new Date(),
  },
  { corsOrigins: config.corsOrigins, trustProxy: config.trustProxy, logger: true },
);

if (await ensureFirstAdmin(db, config.firstAdmin)) {
  app.log.info({ email: config.firstAdmin.email }, 'the first admin account was created');
}

const shutdown = async () => {
  await app.close();
  await db.destroy();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: config.port, host: '0.0.0.0' });
