// Table types of the whole database (BE-DATA-01). Changed together with a migration (BE-MIG-01):
// docs/architecture/data-model.md says what each table and constraint holds.
import type { Generated } from 'kysely';
import type { Role } from './security.ts';

export enum UserStatus {
  Invited = 'INVITED',
  Active = 'ACTIVE',
  Blocked = 'BLOCKED',
  Archived = 'ARCHIVED',
}

export enum EmailCodePurpose {
  Registration = 'REGISTRATION',
  Reset = 'PASSWORD_RESET',
  EmailChange = 'EMAIL_CHANGE',
  Invitation = 'INVITATION',
}

/** The states a booking is stored in; IN_PROGRESS and COMPLETED are derived from CONFIRMED and the clock (BKG-LC-001). */
export enum StoredBookingStatus {
  Requested = 'REQUESTED',
  NeedsCall = 'NEEDS_CALL',
  Confirmed = 'CONFIRMED',
  Rejected = 'REJECTED',
  Cancelled = 'CANCELLED',
}

/** The states a booking shows besides the stored ones: derived from CONFIRMED, the dates and the clock (BKG-LC-001). */
export enum DerivedBookingStatus {
  InProgress = 'IN_PROGRESS',
  Completed = 'COMPLETED',
}

/** The events of BKG-EVT-001: an event and the notification made from it have the same type. */
export enum BookingEventType {
  Created = 'BOOKING_CREATED',
  Changed = 'BOOKING_CHANGED',
  Cancelled = 'BOOKING_CANCELLED',
  Confirmed = 'BOOKING_CONFIRMED',
  CallRequested = 'BOOKING_CALL_REQUESTED',
  Rejected = 'BOOKING_REJECTED',
}

export enum EmailDeliveryStatus {
  Pending = 'PENDING',
  Sending = 'SENDING',
  Sent = 'SENT',
}

export enum PhotoSize {
  Small = 'small',
  Medium = 'medium',
  Large = 'large',
}

export enum EmailKind {
  RegistrationCode = 'REGISTRATION_CODE',
  ResetCode = 'PASSWORD_RESET_CODE',
  EmailChangeCode = 'EMAIL_CHANGE_CODE',
  InvitationCode = 'INVITATION_CODE',
  Notification = 'NOTIFICATION',
}

// Ids are uuid strings; instants are `timestamptz` (Date); money is `numeric(12, 2)`, a decimal
// string (BE-DATA-06); a `daterange` ("[2027-03-10,2027-03-13)") travels as the string pg gives.

interface UsersTable {
  id: Generated<string>;
  email: string;
  password_hash: string | null;
  role: Role;
  status: UserStatus;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email_confirmed_at: Date | null;
  photo_id: string | null;
  created_at: Generated<Date>;
  last_sign_in_at: Date | null;
}

interface SessionsTable {
  id: Generated<string>;
  user_id: string;
  refresh_token_hash: string;
  created_at: Generated<Date>;
  expires_at: Date;
  ended_at: Date | null;
}

interface EmailCodesTable {
  id: Generated<string>;
  user_id: string;
  purpose: EmailCodePurpose;
  email: string;
  code_hash: string;
  sent_at: Date;
  failed_tries: Generated<number>;
  used_at: Date | null;
}

interface SignInFailuresTable {
  id: Generated<string>;
  ip: string;
  failed_at: Date;
}

interface HotelsTable {
  id: Generated<string>;
  name: string;
  city: string;
  country: string;
  stars: number;
  description: string;
  amenities: Generated<string[]>;
  time_zone: string;
  check_in_time: string;
  map_link: string;
  latitude: number;
  longitude: number;
  created_at: Generated<Date>;
  deleted_at: Date | null;
}

interface HotelReceptionistsTable {
  hotel_id: string;
  user_id: string;
}

interface RoomsTable {
  id: Generated<string>;
  hotel_id: string;
  name: string;
  category: string;
  rooms_count: number;
  capacity: number;
  area: number;
  features: Generated<string[]>;
  description: Generated<string>;
  price_per_night: string;
  created_at: Generated<Date>;
  deleted_at: Date | null;
}

interface PhotosTable {
  id: Generated<string>;
  hotel_id: string | null;
  room_id: string | null;
  position: number | null;
  content_type: string;
  created_at: Generated<Date>;
}

interface PhotoRenditionsTable {
  photo_id: string;
  size: PhotoSize;
  /** The key in the file storage, never a URL. */
  file_key: string;
  bytes: number;
}

interface BookingsTable {
  id: Generated<string>;
  room_id: string;
  stay: string;
  guests: number;
  status: StoredBookingStatus;
  price_per_night: string;
  price: string;
  owner_id: string | null;
  visitor_first_name: string | null;
  visitor_last_name: string | null;
  visitor_phone: string | null;
  created_by: string;
  rejection_reason: string | null;
  /** From the product's clock: the database has no default for it. */
  created_at: Date;
}

interface ReviewsTable {
  id: Generated<string>;
  booking_id: string;
  rating: number | null;
  comment: string | null;
  /** From the product's clock: the database has no default for it. */
  created_at: Date;
}

export interface BookingEventsTable {
  id: Generated<string>;
  type: BookingEventType;
  booking_id: string;
  hotel_id: string;
  stay: string;
  actor_id: string;
  reason: string | null;
  occurred_at: Date;
  processed_at: Date | null;
  attempts: Generated<number>;
  next_attempt_at: Date;
}

interface NotificationsTable {
  id: Generated<string>;
  event_id: string;
  recipient_id: string;
  type: BookingEventType;
  booking_id: string;
  hotel_name: string;
  stay: string;
  reason: string | null;
  /** From the product's clock: the database has no default for it. */
  created_at: Date;
  read_at: Date | null;
}

interface EmailDeliveriesTable {
  id: Generated<string>;
  event_id: string;
  recipient_id: string;
  status: EmailDeliveryStatus;
  attempts: Generated<number>;
  sent_at: Date | null;
}

interface SentEmailsTable {
  id: Generated<string>;
  recipient: string;
  kind: EmailKind;
  subject: string;
  body: string;
  code: string | null;
  booking_id: string | null;
  created_at: Generated<Date>;
}

export interface Database {
  users: UsersTable;
  sessions: SessionsTable;
  email_codes: EmailCodesTable;
  sign_in_failures: SignInFailuresTable;
  hotels: HotelsTable;
  hotel_receptionists: HotelReceptionistsTable;
  rooms: RoomsTable;
  photos: PhotosTable;
  photo_renditions: PhotoRenditionsTable;
  bookings: BookingsTable;
  reviews: ReviewsTable;
  booking_events: BookingEventsTable;
  notifications: NotificationsTable;
  email_deliveries: EmailDeliveriesTable;
  sent_emails: SentEmailsTable;
}
