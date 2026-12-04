// Table types of the whole database (BE-DATA-01). Changed together with a migration (BE-MIG-01).
import type { ColumnType, Generated } from 'kysely';
import type { BookingEventType, BookingStatus } from './booking.ts';
import type { Role, UserStatus } from './security.ts';

/** A column the database fills on insert and the code never updates. */
type CreatedAt = ColumnType<Date, Date | undefined, never>;
/** numeric(12, 2): read as a decimal string, written as one (BE-DATA-06). */
type Money = string;

export interface UsersTable {
  id: Generated<string>;
  email: string;
  password_hash: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  role: Role;
  status: UserStatus;
  email_confirmed: Generated<boolean>;
  photo_key: string | null;
  created_at: CreatedAt;
  last_sign_in_at: Date | null;
}

export interface SessionsTable {
  id: Generated<string>;
  user_id: string;
  refresh_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: CreatedAt;
}

export interface CodesTable {
  id: Generated<string>;
  user_id: string;
  purpose: string;
  code_hash: string;
  new_email: string | null;
  expires_at: Date;
  created_at: CreatedAt;
}

export interface SignInFailuresTable {
  ip: string;
  failures: number;
  window_started_at: Date;
  locked_until: Date | null;
}

export interface UploadsTable {
  key: string;
  owner_id: string;
  content_type: string;
  size_bytes: number;
  created_at: CreatedAt;
}

export interface HotelsTable {
  id: Generated<string>;
  name: string;
  city: string;
  country: string;
  stars: number;
  description: string;
  amenities: string[];
  time_zone: string;
  check_in_time: string;
  map_link: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: CreatedAt;
  deleted_at: Date | null;
}

export interface HotelPhotosTable {
  hotel_id: string;
  position: number;
  file_key: string;
}

export interface ReceptionistHotelsTable {
  user_id: string;
  hotel_id: string;
}

export interface RoomsTable {
  id: Generated<string>;
  hotel_id: string;
  name: string;
  category: string;
  rooms: number;
  capacity: number;
  size_m2: number;
  features: string[];
  description: string;
  price_per_night: Money;
  created_at: CreatedAt;
  deleted_at: Date | null;
}

export interface RoomPhotosTable {
  room_id: string;
  position: number;
  file_key: string;
}

export interface BookingsTable {
  id: Generated<string>;
  hotel_id: string;
  room_id: string;
  owner_id: string | null;
  visitor_first_name: string | null;
  visitor_last_name: string | null;
  visitor_phone: string | null;
  created_by: string;
  check_in: string;
  check_out: string;
  guests: number;
  status: BookingStatus;
  reason: string | null;
  price_per_night: Money;
  created_at: Date;
  updated_at: Date;
  decided_at: Date | null;
}

export interface BookingEventsTable {
  id: Generated<number>;
  type: BookingEventType;
  booking_id: string;
  actor_id: string;
  reason: string | null;
  created_at: Date;
  processed_at: Date | null;
  attempts: Generated<number>;
  last_error: string | null;
}

export interface NotificationsTable {
  id: Generated<string>;
  event_id: number;
  user_id: string;
  booking_id: string;
  type: BookingEventType;
  reason: string | null;
  created_at: Date;
  read_at: Date | null;
  emailed_at: Date | null;
}

export interface ReviewsTable {
  id: Generated<string>;
  booking_id: string;
  hotel_id: string;
  author_id: string;
  rating: number | null;
  comment: string | null;
  created_at: Date;
}

export interface Database {
  users: UsersTable;
  sessions: SessionsTable;
  codes: CodesTable;
  sign_in_failures: SignInFailuresTable;
  uploads: UploadsTable;
  hotels: HotelsTable;
  hotel_photos: HotelPhotosTable;
  receptionist_hotels: ReceptionistHotelsTable;
  rooms: RoomsTable;
  room_photos: RoomPhotosTable;
  bookings: BookingsTable;
  booking_events: BookingEventsTable;
  notifications: NotificationsTable;
  reviews: ReviewsTable;
}
