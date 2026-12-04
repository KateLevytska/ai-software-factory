---
name: booking-notifications
description: Applies the events and notifications rules of the booking domain - every booking change as an event written in the same transaction (outbox), delivered by a worker as in-app notifications and e-mails to the right recipients, read and unread, in the contract, the server, the header's bell and the tests. Use when a task changes a booking's state, or builds or verifies notifications or their e-mails.
metadata:
  rules: BKG-EVT-001, BKG-NTF-001
  layers: frontend, backend, qa
---

# Events and notifications

Domain rules: BKG-EVT-001, BKG-NTF-001, with BKG-AUTH-001 for the owner. Factory default: DEF-UI-03 (skill `factory-defaults`: the bell in the header). Reference: `reference-frontend` (`header/notifications`) and its API (`GET /notifications`, `PATCH /notifications/{id}`).

## Contract

- `NotificationType` is a closed enum: `BOOKING_CREATED`, `BOOKING_CHANGED`, `BOOKING_CANCELLED`, `BOOKING_CONFIRMED`, `BOOKING_CALL_REQUESTED`, `BOOKING_REJECTED` — one field, never repeated in a payload.
- `Notification`: `id`, `type`, `bookingId`, `hotelName`, `checkIn`, `checkOut`, `reason` (only for `BOOKING_REJECTED`, else `null`), `createdAt`, `read`.
- `GET /notifications?page=&size=` (own, newest first, `size` 1–50, `domain.pages.notifications` by default) → `{ items, total, page, size }`; `GET /notifications/unread-count` → `{ count }`; `POST /notifications/{id}/read` → 204; `POST /notifications/read-all` → 204. Another user's notification → 404; no session → 401.
- Test support (only with `ENABLE_TEST_SUPPORT=1`): `GET /test/mails?to=` → the e-mails the stub mailer sent to that address, newest first (codes and notifications), so black-box tests read them.

## Server

- The service that changes a booking inserts the event row (`booking_events`: type, booking, actor, reason, time, `processed_at null`) in its own transaction (`be-transactions-constraints` → Events).
- A worker in the backend process takes unprocessed events in order (`FOR UPDATE SKIP LOCKED`), finds the recipients by the event's actor — the receptionists of the hotel for events of the owner, the owner for events of staff (also a change or a cancellation by the front desk), never the actor, nobody for a visitor's booking —, inserts one `notifications` row each (unique `(event_id, user_id)`, so a retry adds nothing), sends each recipient the e-mail through `Mailer`, and marks the event processed. A failed e-mail is retried; the booking is never touched.
- `Mailer` is an interface; until a mail service is connected the product uses the stub, which writes the e-mail to the log and keeps the latest ones for `/test/mails`.
- The owner filter is part of every notification query (BE-SEC-02).

## Client

- The bell (`tpl-notification-bell`) only for the roles that receive notifications — the customer and the receptionist (BKG-NTF-001) —; an admin has no bell, and the client never reads notifications or the unread count for one. The bell sits in the header beside the user menu and on phones beside the menu button: the unread count as a badge (none at 0, "9+" above 9), refreshed on every navigation and every 60 seconds.
- The list: newest first, `PRODUCT_CONFIG.domain.pages.notifications` a page with "More"; each item says its type in words (text constants, never a string compared in a template), the hotel, the dates, the time ("2 год тому") and an unread mark; a rejection shows its reason; a one-word action marks them all read («Прочитано», DEF-UI-14). Empty: "No new notifications".
- Opening an item marks it read and opens its booking: the customer's My bookings on its tab with the booking's details dialog; the staff's bookings page with that booking shown (its period and location in the filter) and its details dialog (`GET /desk/bookings/{id}`).
- A new notification about a booking makes an open staff's bookings page read its list again (BKG-DESK-001).
- The recipients are read from the booking's location's staff at the event (BKG-NTF-001): every one can open the booking it names.

## QA

The scenarios of BKG-EVT-001 and BKG-NTF-001: the recipients of each event type and never the actor, one notification per event and recipient on a retry, the reason of a rejection, the e-mail in `/test/mails`, another user's notification → 404, a receptionist of another hotel gets nothing and every recipient can open the booking (`GET /desk/bookings/{id}` → 200), read and read all with the count; in the browser, the badge, the list, opening an item shows its booking, a new booking appearing on the staff's page without a reload, and the empty state.
