// What an installation needs besides the schema: a first account, reference data.
//   npm run setup
// The Factory's Product preview runs it after every `npm run migrate`, so each step creates only
// what is missing and is safe to run again. Its settings come from core/config.ts.
//   - the first admin (ADMIN_EMAIL, ADMIN_PASSWORD; D-13 of docs/decisions.md);
//   - with SEED_DEMO_DATA=1 and an empty catalog: demo hotels with rooms and photos, a receptionist
//     of the first hotel and a customer (both with DEMO_PASSWORD).
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Kysely } from 'kysely';
import { loadConfig, type Config } from '../src/core/config.ts';
import { generateFileKey, hashPassword } from '../src/core/crypto.ts';
import { createDb } from '../src/core/db.ts';
import type { Database } from '../src/core/db-schema.ts';
import { LocalDiskStorage } from '../src/core/file-storage.ts';
import { PRODUCT_CONFIG } from '../src/core/product.config.ts';
import { Role, UserStatus } from '../src/core/security.ts';
import { PASSWORD_RULE } from '../src/core/validation.ts';
import { DEMO_HOTELS, DEMO_ROOMS } from './demo-data.ts';

type SetupStep = (db: Kysely<Database>, config: Config) => Promise<void>;

const SAMPLE_PHOTOS = path.resolve(import.meta.dirname, '../../frontend/public/samples/cards');
const SAMPLE_COUNT = 4;
const PHOTOS_PER_HOTEL = 3;
const DEMO_RECEPTIONIST = 'reception@yourchoice.ua';
const DEMO_CUSTOMER = 'guest@yourchoice.ua';

function checkPassword(name: string, password: string | null): string {
  if (!password || !PASSWORD_RULE.test(password))
    throw new Error(
      `${name} must meet the password rule (8–16 characters, a-z, A-Z, a digit, a sign)`
    );
  return password;
}

async function createAccount(
  db: Kysely<Database>,
  account: { email: string; password: string; role: Role; firstName: string; lastName: string }
): Promise<string> {
  const row = await db
    .insertInto('users')
    .values({
      email: account.email,
      password_hash: await hashPassword(account.password),
      first_name: account.firstName,
      last_name: account.lastName,
      role: account.role,
      status: UserStatus.Active,
      email_confirmed: true,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

/** The first admin of the installation, when there is no admin yet. */
const createFirstAdmin: SetupStep = async (db, config) => {
  const admin = await db
    .selectFrom('users')
    .select('id')
    .where('role', '=', Role.Admin)
    .executeTakeFirst();
  if (admin || !config.adminEmail) return;
  await createAccount(db, {
    email: config.adminEmail.toLowerCase(),
    password: checkPassword('ADMIN_PASSWORD', config.adminPassword),
    role: Role.Admin,
    firstName: 'Адміністратор',
    lastName: PRODUCT_CONFIG.identity.name,
  });
  process.stdout.write(`setup: first admin ${config.adminEmail}\n`);
};

/** The sample photos as uploaded files of the admin. */
async function uploadSamples(
  db: Kysely<Database>,
  config: Config,
  ownerId: string
): Promise<string[]> {
  const storage = new LocalDiskStorage(config.storageDir);
  const keys: string[] = [];
  for (let i = 1; i <= SAMPLE_COUNT; i++) {
    const data = await readFile(path.join(SAMPLE_PHOTOS, `card-${i}.webp`));
    const key = generateFileKey('webp');
    await storage.save(key, data);
    await db
      .insertInto('uploads')
      .values({ key, owner_id: ownerId, content_type: 'image/webp', size_bytes: data.length })
      .execute();
    keys.push(key);
  }
  return keys;
}

/** A demo hotel further down the list costs a tenth more per place. */
const PRICE_STEP = 0.1;
const computeDemoPrice = (price: number, index: number): string =>
  (price * (1 + index * PRICE_STEP)).toFixed(2);

const pickPhotos = (keys: readonly string[], from: number, count: number): string[] =>
  Array.from({ length: count }, (_, i) => keys[(from + i) % keys.length] ?? '');

/** Demo hotels, rooms and accounts for a fresh installation's empty catalog. */
const seedDemoData: SetupStep = async (db, config) => {
  if (!config.seedDemoData) return;
  const hotel = await db.selectFrom('hotels').select('id').executeTakeFirst();
  const admin = await db
    .selectFrom('users')
    .select('id')
    .where('role', '=', Role.Admin)
    .executeTakeFirst();
  if (hotel || !admin) return;
  const password = checkPassword('DEMO_PASSWORD', config.demoPassword);
  const photos = await uploadSamples(db, config, admin.id);
  const hotelIds: string[] = [];
  for (const [index, demo] of DEMO_HOTELS.entries()) {
    const row = await db
      .insertInto('hotels')
      .values({ ...demo, check_in_time: PRODUCT_CONFIG.domain.stay.checkInTime })
      .returning('id')
      .executeTakeFirstOrThrow();
    hotelIds.push(row.id);
    const hotelPhotos = pickPhotos(photos, index, PHOTOS_PER_HOTEL);
    await db
      .insertInto('hotel_photos')
      .values(hotelPhotos.map((key, position) => ({ hotel_id: row.id, position, file_key: key })))
      .execute();
    for (const [roomIndex, room] of DEMO_ROOMS.entries()) {
      const { basePrice, ...columns } = room;
      const roomRow = await db
        .insertInto('rooms')
        .values({
          ...columns,
          hotel_id: row.id,
          price_per_night: computeDemoPrice(basePrice, index),
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await db
        .insertInto('room_photos')
        .values({
          room_id: roomRow.id,
          position: 0,
          file_key: pickPhotos(photos, index + roomIndex, 1)[0] ?? '',
        })
        .execute();
    }
  }
  const receptionist = await createAccount(db, {
    email: DEMO_RECEPTIONIST,
    password,
    role: Role.Receptionist,
    firstName: 'Олена',
    lastName: 'Коваль',
  });
  await db
    .insertInto('receptionist_hotels')
    .values({ user_id: receptionist, hotel_id: hotelIds[0] ?? '' })
    .execute();
  await createAccount(db, {
    email: DEMO_CUSTOMER,
    password,
    role: Role.Customer,
    firstName: 'Іван',
    lastName: 'Петренко',
  });
  process.stdout.write(
    `setup: ${DEMO_HOTELS.length} demo hotels, ${DEMO_RECEPTIONIST}, ${DEMO_CUSTOMER}\n`
  );
};

const SETUP_STEPS: readonly SetupStep[] = [createFirstAdmin, seedDemoData];

const config = loadConfig();
const db = createDb(config.databaseUrl);
try {
  for (const runStep of SETUP_STEPS) await runStep(db, config);
  process.stdout.write(`setup: ${SETUP_STEPS.length} step(s) done\n`);
} finally {
  await db.destroy();
}
