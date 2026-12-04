// Writes of bookings. Receives the transaction from the service (BE-DATA-03).
import type { Insertable, Selectable } from 'kysely';
import type { Executor } from '../../core/db.ts';
import type { BookingsTable } from '../../core/db-schema.ts';

export type BookingRow = Selectable<BookingsTable>;

export function insertBooking(db: Executor, row: Insertable<BookingsTable>): Promise<BookingRow> {
  return db.insertInto('bookings').values(row).returningAll().executeTakeFirstOrThrow();
}
