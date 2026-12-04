import type { ColumnType, Generated, Insertable, Selectable, Updateable } from 'kysely';

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;
type CreatedAt = ColumnType<Date, Date | string | undefined, never>;

export type Role = 'customer' | 'receptionist' | 'admin';
export type AccountStatus = 'active' | 'blocked' | 'archived';
export type BookingStatus = 'pending' | 'confirmed' | 'call_requested' | 'rejected' | 'cancelled';
export type BookingAction = 'created' | 'changed' | 'cancelled' | 'confirmed' | 'call_requested' | 'rejected';
export type CodePurpose = 'confirm_email' | 'change_email' | 'set_password';

/** Bookings in these states hold their room for their nights. */
export const ACTIVE_BOOKING_STATUSES: readonly BookingStatus[] = ['pending', 'confirmed', 'call_requested'];

export interface HotelsTable {
  id: Generated<number>;
  name: string;
  city: string;
  address: string;
  time_zone: string;
  description: Generated<string>;
  amenities: Generated<string[]>;
  check_in_time: Generated<string>;
  check_out_time: Generated<string>;
  created_at: CreatedAt;
}

export interface RoomsTable {
  id: Generated<number>;
  hotel_id: number;
  number: string;
  name: string;
  category: string;
  capacity: number;
  price_per_night: number;
  area: number | null;
  beds: Generated<string>;
  description: Generated<string>;
  amenities: Generated<string[]>;
  active: Generated<boolean>;
  created_at: CreatedAt;
}

export interface PhotosTable {
  id: Generated<number>;
  hotel_id: number | null;
  room_id: number | null;
  storage_key: string;
  position: Generated<number>;
  created_at: CreatedAt;
}

export interface UsersTable {
  id: Generated<number>;
  email: string;
  password_hash: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  role: Role;
  hotel_id: number | null;
  status: Generated<AccountStatus>;
  email_confirmed_at: Timestamp | null;
  photo_key: string | null;
  created_at: CreatedAt;
}

export interface SessionsTable {
  token_hash: string;
  user_id: number;
  created_at: CreatedAt;
  expires_at: Timestamp;
}

export interface EmailCodesTable {
  id: Generated<number>;
  user_id: number;
  purpose: CodePurpose;
  email: string;
  code_hash: string;
  attempts: Generated<number>;
  expires_at: Timestamp;
  consumed_at: Timestamp | null;
  created_at: CreatedAt;
}

export interface BookingsTable {
  id: Generated<number>;
  hotel_id: number;
  room_id: number;
  customer_id: number | null;
  visitor_name: string | null;
  visitor_phone: string | null;
  visitor_email: string | null;
  guests: number;
  check_in: string;
  check_out: string;
  price_per_night: number;
  total_price: number;
  status: BookingStatus;
  rejection_reason: string | null;
  created_by: number;
  created_at: CreatedAt;
  updated_at: Timestamp;
}

export interface BookingEventsTable {
  id: Generated<number>;
  booking_id: number;
  actor_id: number;
  action: BookingAction;
  details: ColumnType<Record<string, unknown>, string | undefined, string>;
  created_at: CreatedAt;
}

export interface ReviewsTable {
  id: Generated<number>;
  booking_id: number;
  hotel_id: number;
  customer_id: number;
  stars: number | null;
  comment: string | null;
  created_at: CreatedAt;
}

export interface NotificationsTable {
  id: Generated<number>;
  user_id: number;
  kind: string;
  booking_id: number | null;
  title: string;
  body: string;
  read_at: Timestamp | null;
  created_at: CreatedAt;
}

export interface Database {
  hotels: HotelsTable;
  rooms: RoomsTable;
  photos: PhotosTable;
  users: UsersTable;
  sessions: SessionsTable;
  email_codes: EmailCodesTable;
  bookings: BookingsTable;
  booking_events: BookingEventsTable;
  reviews: ReviewsTable;
  notifications: NotificationsTable;
}

export type User = Selectable<UsersTable>;
export type Hotel = Selectable<HotelsTable>;
export type Room = Selectable<RoomsTable>;
export type Booking = Selectable<BookingsTable>;
export type NewBooking = Insertable<BookingsTable>;
export type BookingUpdate = Updateable<BookingsTable>;
