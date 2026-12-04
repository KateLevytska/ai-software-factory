// Data migration (BE-MIG-03): demo rooms so the frontend sandbox has offers to show.
import type { Kysely } from 'kysely';

const DEMO = [
  { room_type: 'Single', capacity: 1, price_per_night: '80.00' },
  { room_type: 'Double', capacity: 2, price_per_night: '120.00' },
  { room_type: 'Family suite', capacity: 4, price_per_night: '210.00' },
];

interface Seed {
  rooms: { room_type: string; capacity: number; price_per_night: string };
}

export async function up(db: Kysely<unknown>): Promise<void> {
  await (db as Kysely<Seed>).insertInto('rooms').values(DEMO).execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await (db as Kysely<Seed>)
    .deleteFrom('rooms')
    .where(
      'room_type',
      'in',
      DEMO.map(room => room.room_type)
    )
    .execute();
}
