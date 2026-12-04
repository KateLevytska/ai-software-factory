---
name: booking-lifecycle-ownership
description: Defines the server-side lifecycle, ownership and event rules of the booking domain - allowed transitions, read requests that never write, owner and staff permissions, one record for bookings made on behalf, reviews and domain events. Use when a server-side task reads, changes, cancels or reviews bookings.
metadata:
  rules: BKG-LC-001, BKG-LC-002, BKG-AUTH-001, BKG-REV-001, BKG-EVT-001
  layers: backend, qa
---

# Lifecycle, ownership and events on the server

Domain rules: BKG-LC-001, BKG-LC-002, BKG-AUTH-001, BKG-REV-001, BKG-EVT-001.

## Lifecycle (BKG-LC-001)

- Creating and the owner's change → `REQUESTED`. Staff: `REQUESTED | NEEDS_CALL → CONFIRMED`, `REQUESTED → NEEDS_CALL` (a call is asked for only before confirming), `REQUESTED | NEEDS_CALL → REJECTED` with a required reason (422 without one), kept on the booking for its owner; a `CONFIRMED` booking is cancelled, never rejected (409). The owner, and the staff of the booking's location: `REQUESTED | CONFIRMED | NEEDS_CALL → CANCELLED`. Then `CONFIRMED → IN_PROGRESS → COMPLETED` by time.
- Each transition is allowed to its actor only: an owner confirming, rejecting or asking for a call is forbidden, and so is staff acting outside their location; any other state is a conflict naming BKG-LC-001.
- A terminal booking (`REJECTED`, `CANCELLED`, `COMPLETED`) cannot be changed: conflict naming BKG-LC-001.

## A booking's details

- `GET /bookings/{id}` → the owner's own booking (another's → 404, BKG-AUTH-001) with its hotel, room, a photo, the dates and nights, the guests, the state, the price, a rejection's reason and when it was made: what the details dialog of My bookings shows (DEF-UI-05) and where a notification opens.
- The change form opens filled with these values (DEF-FORM-03).

## Change and cancellation (BKG-LC-002)

- Allowed while `REQUESTED`, `CONFIRMED` or `NEEDS_CALL` and until `domain.stay.changeWindowHours` hours before the start (the location's check-in time in its time zone); outside that: conflict naming BKG-LC-002.
- A change (`PUT` of the booking: location, resource, unit, dates, party size) is validated like a new booking — period, capacity, overlap — with the booking's own period excluded, atomically (BKG-INV-001), and keeps the id. The owner's change sets `REQUESTED`; a staff member's change (the front desk) keeps the state: staff do not confirm their own change.
- The form's choices come from read operations that never write: the locations; the resources of a location with a free unit for the dates and party size; the free units of a resource. Each takes the booking to change, so its own period counts as free.
- Time-driven states (`IN_PROGRESS`, `COMPLETED`) are **derived** from the clock and the period at read time, or written by a scheduled job. A read request never writes.
- Cancelling keeps the record (no hard delete) and releases the period.

## Ownership (BKG-AUTH-001)

- An owner reads and changes only their own bookings; another owner's booking is reported as not found.
- Staff act only within their assignment (e.g. their location); outside it the request is forbidden.
- A booking made by staff for a registered user is **one** record: owner = that user, created by = the staff member.

## Reviews (BKG-REV-001)

One review per booking, by its owner, once the booking is `COMPLETED` (after check-out), never changed afterwards; rating `fields.ratingMin`–`fields.ratingMax` and comment ≤ `domain.reviews.commentMaxLength` characters, both optional but not both empty; one review per booking is a unique constraint, not read-then-write. A resource's score is the mean of its reviews' ratings (on the same scale, one decimal); no moderation.

## Events (BKG-EVT-001)

Every change of a booking writes one event of a closed list (`BookingCreated`, `BookingChanged`, `BookingCancelled`, `BookingConfirmed`, `BookingCallRequested`, `BookingRejected`) in the same transaction (an outbox); a worker delivers it after the commit and retries it. A failing consumer never rolls back or blocks the booking. Notifications and e-mails are the consumers (skill `booking-notifications`, BKG-NTF-001).

## Tests

The scenario of each rule in `invariants.md`, plus: listing bookings twice in a row leaves stored states unchanged.
