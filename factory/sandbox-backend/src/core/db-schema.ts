// Table types of the whole database (BE-DATA-01). Changed together with a migration (BE-MIG-01).
import type { ColumnType, Generated } from 'kysely';

/** A calendar date travels as YYYY-MM-DD (the pg type parser is set in db.ts). */
type DateColumn = ColumnType<string, string, never>;

export interface RoomsTable {
  id: Generated<string>; // uuid
  room_type: string;
  capacity: number;
  /** numeric(12,2) as a decimal string (BE-DATA-06). */
  price_per_night: string;
  created_at: Generated<Date>;
}

export enum BookingStatus {
  Confirmed = 'CONFIRMED',
  Cancelled = 'CANCELLED',
}

export interface BookingsTable {
  id: Generated<string>; // uuid
  room_id: string;
  owner_id: string;
  check_in: DateColumn;
  check_out: DateColumn;
  guests: number;
  status: BookingStatus;
  /** numeric(12,2): price per night × nights, as a decimal string. */
  total: string;
  created_at: Generated<Date>;
}

export interface Database {
  rooms: RoomsTable;
  bookings: BookingsTable;
}
