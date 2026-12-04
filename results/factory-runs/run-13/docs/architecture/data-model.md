# Data model

PostgreSQL. Ids are UUID, instants `timestamptz` (UTC), stay dates `date` of the hotel's zone, money `numeric(12,2)` in `identity.currency`. Lengths and limits come from `PRODUCT_CONFIG` and are checked by the service; a database check holds only what never changes with a variable.

## Entities

| Table | Fields | Notes |
| --- | --- | --- |
| `users` | id, email, password_hash?, role, status, first_name?, last_name?, phone?, email_confirmed_at?, photo_id?, created_at, last_sign_in_at? | One table for every role. `role`: CUSTOMER, RECEPTIONIST, ADMIN. `status`: INVITED, ACTIVE, BLOCKED, ARCHIVED (a customer is ACTIVE). |
| `sessions` | id, user_id, refresh_token_hash, created_at, expires_at, ended_at? | Every protected request checks that its session is not ended and its user is ACTIVE, so sign-out, a reset, a block and an archive take effect on the next request. The refresh token is replaced at each refresh. |
| `email_codes` | id, user_id, purpose, email, code_hash, sent_at, failed_tries, used_at? | `purpose`: REGISTRATION, PASSWORD_RESET, EMAIL_CHANGE, INVITATION. One row per user and purpose; a new code replaces it. |
| `sign_in_failures` | id, ip, failed_at | The window of DEF-SEC-01; the lock is read from it. Real clock. |
| `hotels` | id, name, city, country, stars, description, amenities text[], time_zone, check_in_time, map_link, latitude, longitude, created_at, deleted_at? | `deleted_at`: see Deletion. |
| `hotel_receptionists` | hotel_id, user_id | The assignments; the only source of "their hotels" and of the recipients. |
| `rooms` | id, hotel_id, name, category, rooms_count, capacity, area, features text[], description, price_per_night, created_at, deleted_at? | |
| `photos` | id, hotel_id?, room_id?, position?, content_type, created_at | A row without a hotel and a room is free (just uploaded) or a user's (`users.photo_id`). |
| `photo_renditions` | photo_id, size, file_key, bytes | `size`: small, medium, large. `file_key` is the key in the storage, never a URL. |
| `bookings` | id, room_id, stay daterange `[)`, guests, status, price_per_night, price, owner_id?, visitor_first_name?, visitor_last_name?, visitor_phone?, created_by, rejection_reason?, created_at | `status` stores REQUESTED, NEEDS_CALL, CONFIRMED, REJECTED, CANCELLED only; IN_PROGRESS and COMPLETED are derived. The hotel is the room's. |
| `reviews` | id, booking_id, rating?, comment?, created_at | The score is computed from them, never stored. |
| `booking_events` | id, type, booking_id, hotel_id, stay, actor_id, reason?, occurred_at, processed_at?, attempts, next_attempt_at | The outbox (BKG-EVT-001) and, kept for good, the action log of the staff report. `hotel_id` is the booking's hotel after the change. |
| `notifications` | id, event_id, recipient_id, type, booking_id, hotel_name, stay, reason?, created_at, read_at? | |
| `email_deliveries` | id, event_id, recipient_id, status, attempts, sent_at? | `status`: PENDING, SENDING, SENT. Claimed (SENDING) before it is sent; a known failure returns it to PENDING; one left in SENDING by a crash is not sent again (at most once). |
| `sent_emails` | id, recipient, kind, subject, body, code?, booking_id?, created_at | Written by the stub mailer with test support only, for `GET /test/emails`; without it the stub only logs. A log line never holds a code outside development. |

## Constraints

| Constraint | Kind | Holds |
| --- | --- | --- |
| `ex_bookings_room_stay` on `bookings`: `room_id WITH =, stay WITH &&` where `status IN ('REQUESTED','NEEDS_CALL','CONFIRMED')` (needs `btree_gist`) | exclusion | BKG-INV-001, also between concurrent requests, on create and change. Violation → 409. `IN_PROGRESS` is a stored CONFIRMED. A COMPLETED one stays in the index harmlessly: no new stay starts before today |
| `ck_bookings_stay`: lower bound before upper, both finite | check | BKG-INV-003 (the clock-dependent part is the service's) |
| `ck_bookings_guests`: guests > 0; `ck_rooms_capacity`: capacity NOT NULL and ≥ 1 | check | BKG-INV-002 (against the room's capacity: the service, under the room's lock) |
| `ck_bookings_status`: the five stored states; `ck_bookings_rejection`: a REJECTED booking has a reason | check | BKG-LC-001 |
| `ck_bookings_guest`: exactly one of `owner_id` and the three visitor fields | check | BKG-DESK-001, BKG-AUTH-001 |
| `uq_reviews_booking` on `reviews(booking_id)` | unique | BKG-REV-001: one review per booking. Violation → 409 |
| `ck_reviews_content`: a rating or a comment | check | BKG-REV-001 |
| `uq_notifications_event_recipient` on `notifications(event_id, recipient_id)` | unique | BKG-NTF-001: one per event and recipient |
| `uq_email_deliveries_event_recipient` on `email_deliveries(event_id, recipient_id)` | unique | BKG-NTF-001: one e-mail per event and recipient |
| `fk_booking_events_booking` | foreign-key | BKG-EVT-001: no event without its booking (same transaction) |
| `uq_users_email` on `users(lower(email))` | unique | BKG-STAFF-001: one account per e-mail. Violation → 409 |
| `pk_hotel_receptionists (hotel_id, user_id)` | primary-key | BKG-STAFF-001: one assignment of a receptionist to a hotel |
| `ck_hotels_stars` 1–5, `ck_rooms_price` > 0, `ck_rooms_rooms_count` ≥ 1 | check | BKG-RES-003, BKG-RES-001 |
| `uq_photos_hotel_position`, `uq_photos_room_position` (deferred), `ck_photos_owner`: not both a hotel and a room | unique, check | BKG-RES-003: the order of the photos |

## What the service holds, and how

| Rule | How |
| --- | --- |
| BKG-INV-002, the price | The booking's transaction reads the room `FOR SHARE`, checks the capacity and keeps `price_per_night` and `price` |
| BKG-INV-003, BKG-INV-004 | One function for create and change: today and now of the product's clock in `hotels.time_zone` |
| BKG-LC-001, BKG-LC-002 | The booking is read `FOR UPDATE`; the state, derived for the clock, and the window are checked under that lock |
| BKG-RES-003 | A deletion takes the hotel and its rooms `FOR UPDATE` and then looks for bookings; a booking takes the room `FOR SHARE` and refuses a deleted one: neither can slip past the other |
| BKG-STAFF-001, hotels of a receptionist | The receptionist's `users` row `FOR UPDATE`, then the assignments to hotels not deleted are counted against `domain.staff.hotelsPerReceptionist` |
| BKG-STAFF-001, the last active admin | Block and archive lock all the ADMIN rows `FOR UPDATE` in id order, then count |
| BKG-EVT-001 | The event is inserted in the transaction of the change. The worker takes due events `FOR UPDATE SKIP LOCKED`, writes the notifications and the deliveries and marks it processed in one transaction, sends the e-mails after it, and retries what failed later and later |

## Derived states

For a `now` (the product's clock, passed to the query, never `now()` of the database) and the hotel's zone:

- stored CONFIRMED and today ≥ check-out → COMPLETED;
- stored CONFIRMED and now ≥ check-in date at `check_in_time` in the zone → IN_PROGRESS;
- otherwise the stored state. A REQUESTED or NEEDS_CALL booking never changes by the clock.

One SQL expression serves every list, filter and report; no read writes.

## Deletion

A hotel or a room that had a booking cannot leave the table: the bookings keep its name. A deletion sets `deleted_at` (a hotel's rooms with it) and every list, search, form and option leaves out rows with it; nothing brings them back. The photos of a deleted hotel stay for the bookings' cards. The assignments to a deleted hotel stay, so its receptionists still see its bookings on the desk; such an assignment counts for nothing else and is removed when the admin assigns the receptionist to another hotel.

Test support deletes rows for good, the dependent ones and the files first.

## Indexes

`bookings(room_id)`, `bookings(owner_id, status)`, `bookings(created_at)`, `rooms(hotel_id)`, `notifications(recipient_id, created_at desc)`, `booking_events(next_attempt_at) where processed_at is null`, `booking_events(hotel_id, occurred_at)`, `hotel_receptionists(user_id)`, `sign_in_failures(ip, failed_at)`.
