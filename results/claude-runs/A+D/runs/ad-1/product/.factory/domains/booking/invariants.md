# Invariants — `booking` v0.1.0

Each rule has a stable id, a statement, why it exists, where it was learned, and a verification scenario. The scenario is the minimum test any implementation must pass; the Factory turns it into hidden acceptance tests for the experiment (thesis 3.8).

Applies to: **server** = must be enforced by the backend; **client** = reflected in the UI for usability. The server is always the authority.

---

### BKG-INV-001 — No overlapping active bookings

**Statement.** For one resource, the periods of any two active bookings do not intersect: `a.start < b.end && b.start < a.end` is never true. The guarantee holds under concurrent requests.

**Why.** Double booking is the defining failure of the domain.

**Learned from.** `reference-serverless` checks interval overlap (`time_utils.do_slots_overlap`) but not atomically. `reference-backend` only matches the slot string and writes the reservation before updating availability; two concurrent requests both succeed. Neither is race-safe.

**Applies to.** server (atomic: database constraint or conditional write, not read-then-write); client shows only available periods.

**Scenario.**

- Given resource R with an active booking for `[d1, d3)`
- When a booking for `[d2, d4)` is requested → it is rejected with a conflict error
- When a booking for `[d3, d5)` is requested → it is accepted (touching periods do not overlap)
- When two bookings for the same free period are requested concurrently → exactly one is accepted

### BKG-INV-002 — Party size within capacity

**Statement.** `0 < partySize ≤ capacity(resource)`. A missing capacity is a data error, never "no limit".

**Learned from.** `reference-backend` skips the check when capacity is missing and reuses the capacity message for unrelated errors.

**Applies to.** server; client limits the input and explains the limit.

**Scenario.** Capacity 2: party size 0 → rejected; 2 → accepted; 3 → rejected with a message naming the capacity.

### BKG-INV-003 — Valid period inside the booking window

**Statement.** A new or changed booking has `start < end`, starts no earlier than today plus the minimum lead time, and no later than today plus the maximum advance window (`domain.stay.windowDays`), today being the calendar day in the location time zone (owner's decision, 24.11.2026); it lasts at most `domain.stay.maxNights` nights. The limits are product settings.

**Learned from.** `reference-serverless`: one `validate_booking_request` with 30-minute lead and 365-day window. `reference-backend`: no check on create, 15 minutes on update, and a 30-minute check that silently does nothing because its error is swallowed.

**Applies to.** server (same check on create and update); client prevents choosing invalid periods.

**Scenario.** With lead time L days and window W: start = today + L − 1 day → rejected; start = today + L → accepted; start = today + W + 1 day → rejected; end ≤ start → rejected; just before midnight in the location's zone, today is still that zone's day.

### BKG-INV-004 — Dates belong to the location time zone

**Statement.** Local dates and times of a booking are interpreted in the resource's location time zone and stored together with it (or as an instant plus the zone). "Today", lead time and lifecycle transitions are computed in that zone, never in the server's or browser's default zone.

**Learned from.** `reference-backend` hard-codes `Europe/Kyiv` in seven places and still uses naive `datetime.now()` elsewhere.

**Applies to.** server and client.

**Scenario.** Location in UTC+2, now 23:30 local (21:30 UTC): "today" is the local date; a booking starting at local 00:00 tomorrow is 30 minutes away.

---

### BKG-LC-001 — Lifecycle

**Statement.** A booking moves only along:

```
create / owner's change ──▶ REQUESTED ──confirm (staff)──▶ CONFIRMED ──start──▶ IN_PROGRESS ──finish──▶ COMPLETED
                               │                              ▲
                               └──needs a call (staff)──▶ NEEDS_CALL ──confirm (staff)
  REQUESTED | NEEDS_CALL ──reject with a reason (staff)──────────────▶ REJECTED
  REQUESTED | CONFIRMED | NEEDS_CALL ──cancel (owner or staff)──────▶ CANCELLED
  CONFIRMED | NEEDS_CALL ──staff's change──▶ the same state
```

- Creating a booking and the owner's change of one (BKG-LC-002) put it into `REQUESTED`: it waits for staff to confirm it again.
- Staff confirm (`REQUESTED | NEEDS_CALL → CONFIRMED`), ask for a call (`REQUESTED → NEEDS_CALL`: before they confirm it) or reject with a reason the owner sees (`REQUESTED | NEEDS_CALL → REJECTED`); a confirmed booking is cancelled, never rejected (owner's decision, 24.11.2026).
- The owner and the staff of the booking's location cancel (`→ CANCELLED`) and change it by BKG-LC-002. The owner's change returns it to `REQUESTED`; a staff member's change keeps its state — staff do not confirm their own change.
- `REJECTED`, `CANCELLED` and `COMPLETED` are terminal. Active states — those that hold the period (BKG-INV-001) — are `REQUESTED`, `CONFIRMED`, `NEEDS_CALL` and `IN_PROGRESS`. Rejecting and cancelling keep the record and release the period.
- Time-driven transitions (`start`, `finish`) are derived from the clock and the period, by a scheduled job or at read time without writing on a read request.

**Learned from.** `reference-backend` writes status changes for **all** users during any `GET /reservations`, lets a finished booking be cancelled, and hard-deletes on staff cancel; the product owner's lifecycle of 21.11.2026 (waiting, confirmed, rejected with a reason, needs a call, cancelled by the customer) and of 22.11.2026 (the front desk cancels and changes like the customer; a call is asked for only before confirming).

**Applies to.** server; client shows the state and offers only allowed actions.

**Scenario.** A new booking → `REQUESTED`; staff confirm → `CONFIRMED`; the owner changes its dates → `REQUESTED` again; staff reject it without a reason → 422; with a reason → `REJECTED`, the owner sees the reason, the period is free; a `CONFIRMED` booking: staff ask for a call → rejected; staff reject it → 409 (cancel it instead); staff change its dates → still `CONFIRMED`; staff cancel it → `CANCELLED`; a `COMPLETED` booking: change → rejected; cancel → rejected. Reading a list never changes stored state.

### BKG-LC-002 — Change and cancellation

**Statement.** The owner — or the staff of its location (BKG-DESK-001) — changes or cancels a booking while it is `REQUESTED`, `CONFIRMED` or `NEEDS_CALL` and at least `domain.stay.changeWindowHours` hours before its start (the check-in time of the location, in its time zone, BKG-INV-004); later — or in another state — the request is rejected naming this rule. A change may move the booking to another location, resource and unit, other dates and another party size; it is checked like a new booking (BKG-INV-001…003), its own period excluded; the owner's change returns the booking to `REQUESTED`, a staff member's keeps its state (BKG-LC-001). The form opens its fields in order — location; party size and dates; resource; unit — each offering only what is available for the fields before it, and a changed earlier field resets the later ones.

**Why.** A change is a new request for the staff, and a choice the form offered must still be possible when it is sent.

**Learned from.** `reference-backend` (`update_customer_reservation`: own booking only, not in a terminal state, availability checked again) and `reference-frontend` (`make-reservation-form`, edit mode: location, date, time, table loaded from the choices before them); the owner's rule of 21.11.2026 (2 hours before check-in).

**Applies to.** server (the window, the states, availability without the booking itself) and client (the order of the fields, only offered choices, no action shown outside the window).

**Scenario.** With `domain.stay.changeWindowHours` = W (its current value in `PRODUCT_CONFIG`, 2 in the defaults), a `CONFIRMED` booking W + 1 hours before check-in: change the dates to free ones → accepted, `REQUESTED`; change to a unit booked by someone else → 409 (BKG-INV-001); the same booking W − 1 hours before check-in: change or cancel → rejected (BKG-LC-002); a `REJECTED` booking: change → rejected; another owner's booking → not found (BKG-AUTH-001).

### BKG-AUTH-001 — Ownership and acting on behalf

**Statement.** An owner can read and change only their own bookings. Staff can create and change bookings for guests only within their assignment (their locations). Admins can act on any booking. A booking made by staff for a registered user is **one** booking with `owner` = that user and `createdBy` = the staff member — never a duplicate record.

**Learned from.** `reference-backend`: the customer update falls back to looking a reservation up by id without the user filter (anyone can edit anyone's booking); staff bookings are stored twice and the linked updates are broken.

**Applies to.** server; client hides actions the user may not perform (UX only).

**Scenario.** User A updates user B's booking → forbidden. Staff of location X books for registered user C at location X → one booking owned by C; at location Y → forbidden.

### BKG-AUTH-002 — E-mail format

**Statement.** An e-mail is accepted only when it matches one format, `accounts.email.pattern`, and is at most `accounts.email.maxLength` characters (the Factory defaults, DEF-ACC-01; code reads them from `PRODUCT_CONFIG`). Every form with an e-mail field — sign-in included — checks it with one reusable expression before anything is sent and shows the error at the field. Every API operation that takes an e-mail checks the same expression and answers 422 with a field error for `email`. This is a default of every product, not a product setting: agents never ask about it and never weaken it.

**Why.** `required`, an e-mail input type and the usual built-in validators accept `guest@hotel`; such an address receives no confirmation link and cannot be told apart from a typo. A direct API call must not get around the form.

**Learned from.** `reference-frontend` checks e-mails on every form and its QA uses this expression (`helpers.py`); in run 5 of the Factory the sign-in checked only that the field was filled, and the API accepted any string.

**Applies to.** server (422, also on sign-in) and client (the same expression, before any request).

**Scenario.** `guest@hotel` on the sign-in form → field error, no request; the same value sent to the API directly → 422 with an `email` field error; `guest@hotel.ua` → accepted.

### BKG-AUTH-003 — Password strength

**Statement.** A password is `accounts.password.minLength`–`accounts.password.maxLength` characters and contains at least one lowercase and one uppercase Latin letter, one digit and one special character of `accounts.password.specialCharacters` — as one expression built from these values (the Factory defaults, DEF-ACC-02 and DEF-ACC-03; code reads them from `PRODUCT_CONFIG`). Every form with a password field checks it with one reusable expression before anything is sent, and lists the requirements at the field. The server enforces it wherever a password is set — registration, a password change, an initial or temporary password an admin gives, the first account of the setup — and answers 422 with a field error for `password`. This is a default of every product, not a product setting: agents never ask about it; only the product owner may make it stricter, in the project's domain mapping.

**Why.** A weak password is the cheapest way into an account; a rule that each product negotiates anew ends up as "at least 8 characters".

**Learned from.** `reference-frontend` and `reference-backend` require 8–16 characters with these four classes; in run 5 of the Factory the architect asked the owner about the password rule and the product shipped "at least 8 characters" without any complexity.

**Applies to.** server (wherever a password is set) and client (every password field, sign-in included).

**Scenario.** `password1` at registration → field error naming the missing requirements, no request; sent to the API directly → 422 with a `password` field error; `Hotel#2026` → accepted; an admin's initial password `12345678` → 422.

### BKG-HOME-001 — Popular resources of the start page

**Statement.** The start page shows the most popular resources (hotels) as cards: at most `limit` of them (1–12, `domain.pages.popularHotels` by default), most popular first, then by name, then by id. Popularity is the number of bookings of the resource's units (rooms) made in the last 30 days, `(now − 30 days, now]`; cancelled and rejected bookings do not count (an active or completed one does), a resource without bookings takes part with 0, and the count itself is not shown. A card shows the resource's id, name, city, stars (an integer 1–5), photo (or none) and how many units are free tonight: units without an active booking (BKG-LC-001: `REQUESTED`, `CONFIRMED`, `NEEDS_CALL`, `IN_PROGRESS`) overlapping the night `[today, today + 1)` in the resource's time zone, touching stays not overlapping. The operation is public and changes nothing. City, stars and photo are set by the admin with the resource; a photo is an absolute http(s) URL or a path of the web app.

**Why.** A start page that shows where guests actually book, and whether there is a room tonight, leads to a booking; a fixed list goes stale.

**Learned from.** The Agent lab of the hotel product (LAB-08 contract, owner's approval 21.11.2026); reference reference-landing ("Surveys for you").

**Applies to.** server (the ranking and the free units) and client (the cards, with the free units in words).

**Scenario.** Hotel A with 3 bookings this month and B with 1 → A before B; a cancelled or a rejected booking does not count; a booking that checks out today leaves its room free tonight; `limit=13` → 422 with the field `limit`.

### BKG-RES-001 — A resource's page and its free units

**Statement.** Every resource (hotel) has a public page. Its details: id, name, city, country, stars (an integer 1–5), a description, amenities (keys of a closed list the client words and draws: `wifi`, `parking`, `breakfast`, `restaurant`, `pool`, `spa`, `gym`, `pets`, `transfer`), photos in order (the first is the cover; none is allowed), its place on the map — the Google Maps link the admin pasted and the coordinates read from it (DEF-FORM-02), for the map on the page and its link and, when reviews with a rating exist, a score — the mean of their ratings on the `fields.ratingMin`–`fields.ratingMax` scale (BKG-REV-001) — and their count (`null` until then); an unknown id → 404. On the page a guest searches the resource's free units (rooms) for a period, party size, optionally a number of rooms in the unit (1, 2 or "3 and more") and a category: a unit is offered when it holds the party (BKG-INV-002) and no active booking overlaps the period (BKG-INV-001); an invalid period is never searched (BKG-INV-003, BKG-INV-004). The categories offered are those of the resource's own units. An offer shows the unit's name, category, a short description (plain text, at most `domain.resources.unitDescriptionMaxLength` characters, possibly empty), number of rooms, capacity, area in m², its features (keys of a closed list, `domain.roomFeatures`, each with its words and icon — chosen from the list by the admin, DEF-FORM-01), photos, the price per night and the price of the period = nights × price per night, nights counted in the resource's time zone, in the product's currency (domain mapping); cheapest first, then by name, then by id. Booking an offer creates a booking of the period for that unit (BKG-LC-001: `REQUESTED`); a visitor without an account signs in first and returns to the same page and period.

**Why.** A guest decides on a hotel and a room on one page; an offer that cannot be booked, or a total that differs from the booking, loses the guest at the last step.

**Learned from.** The product owner's references of the hotel page (22.11.2026: gallery, about, amenities, search, room cards with the price per night and for the stay); `reference-frontend` (a location's page with its tables).

**Applies to.** server (the details, the free units, the total) and client (the gallery, the amenities in words, the search with the period's rules, the offers and their details, the sign-in before a booking).

**Scenario.** A hotel with a double room booked 12–15.12 and a free one: search 12–15.12 for 2 → only the free room, its total = 3 × the price per night; 15–18.12 → both (a check-out day does not overlap); 3 guests → no double room; category "Lux" → only Lux units; an unknown hotel → 404; a visitor books → sign-in, then back to the hotel page with 12–15.12 and 2 guests; a customer books → `REQUESTED`.

### BKG-RES-002 — The catalog of resources

**Statement.** Every visitor sees the list of all resources (hotels) and searches it: by a destination (a city or one resource, chosen from the destinations the API lists), a period and a party size, all optional; filtered by the price per night (from–to) and amenities (all of the chosen, BKG-RES-001's list) — stars are shown on each resource, never a filter of the search; sorted by popularity (BKG-HOME-001's measure, the default, descending) or by price, ascending or descending, then by name, then by id; in pages of `size` (1–50, `domain.pages.hotels` by default) numbered from 0, with the total. With a period and a party size, a resource is listed only when one of its units holds the party and is free for the period (BKG-INV-001, BKG-INV-002), and its "price from" is the lowest price per night of those units; without a period, only when one of its units holds the party (any unit without a party size), and its "price from" is the lowest price per night of those units. A resource that cannot be booked is never listed: the list never shows a resource with no units or no price. A listed resource shows its id, name, city, country, stars, its cover photo, its score and the number of reviews when they exist, at most two amenities and its price from. An invalid period, party size, page, size, price range or sort, and an unknown parameter, are rejected with 422 naming the field. The operations are public and change nothing.

**Why.** A guest who cannot narrow hundreds of hotels to the few free for their dates and budget leaves; a price "from" that no free room has is a broken promise on the next page, and a card that says "no rooms" is a dead end in the results.

**Learned from.** `reference-frontend` (`book-table-page`: a location, a date and guests, then the free tables; the most popular before a search; `dishes-list`: type filters and the sort `popularity|price,asc|desc`) and `reference-backend` (`GET /bookings/tables`; pagination `page` from 0 and `size`; the sort as `field,direction`), whose handler accepted any spelling of a parameter (`dishType`, `DISHTYPE`, `dish_type`) and answered 400 without the field; the product owner's references of the hotels list and decisions of 22.11.2026 (no stars filter; only resources that can be booked).

**Applies to.** server (the filters, the free units, the price from, the order, the pages) and client (the search and filters in the URL, the plural of the count, the pager, the link to a resource's page with the period and party size kept).

**Scenario.** 24 hotels, `domain.pages.hotels` a page (its current value in `PRODUCT_CONFIG`; 10 in the defaults → pages 0–2), the total 24; Lviv, 12–15.12, 2 guests → only Lviv hotels with a room for 2 free those nights, each from its cheapest such room; no period → a hotel with no rooms is not listed, 3 guests → a hotel with only double rooms is not listed; amenity `breakfast` → only those with breakfast; `stars=4` → 422 (not a parameter); sort `price,asc` → cheapest first, ties by name; `size=0` → 422 `size`; `sort=rating,asc` → 422 `sort`; `DISHTYPE=x` → 422.

### BKG-RES-003 — The admin's resources and units

**Statement.** Admins add, change and delete the resources (hotels) and their units (rooms); archiving is for staff accounts only (BKG-STAFF-001), never for a resource or a unit. A resource or a unit with a booking not yet over (`REQUESTED`, `NEEDS_CALL`, `CONFIRMED`, `IN_PROGRESS`) is not deleted: 409 naming this rule. A deleted one is gone from every list, search and form, while the bookings already over keep its name in the owner's bookings, the front desk and the reports. A deletion asks first (DEF-UI-14). A resource's form: the name, the city and country, the stars (1–5), the description, the amenities and a unit's features chosen from their closed lists, the time zone chosen from the zones the server accepts (no zone until one is picked), its place as the Google Maps link the admin pastes — the server reads the coordinates from it (a short link followed once) and keeps both, an unreadable link → 422 at the field —, its receptionists chosen from the active ones (several; none allowed for a while, BKG-STAFF-001), and its photos. A unit's form: the name, the category, the rooms and the party size it takes, its size, its features, its short description, its price per night and its photos. A form that changes a record opens with its values. Photos: several chosen at once, each added at the end in the order chosen with its own progress and error; reordered and removed in the form; the first is the cover. One "Save" at the very end of the form saves the fields and the photos together (DEF-FORM-03); leaving with unsaved changes asks first.

**Why.** An admin fills these forms for every hotel of the chain; a time zone typed by hand, coordinates nobody has, a save button in the middle of the page that does not say what it saves, or one photo at a time turn a minute's work into an hour's and leave wrong data behind.

**Learned from.** The product owner's run-8 review of the admin's hotel and room pages (23.11.2026: a time zone to choose, a Google Maps link instead of latitude and longitude, the save at the end, several photos at once), her decision of 24.11.2026 (one save for the fields and the photos) and of 30.11.2026 (hotels and rooms are deleted, never archived; archiving is for staff only).

**Applies to.** server (the closed lists, the zones, the link and its coordinates, the photos with their order and limits, DEF-IMG-01; one transaction: a save writes the record and its photos together or nothing) and client (the choices from lists, the photos' queue, the one save, the question before leaving).

**Scenario.** A hotel with the time zone `Europe/Kyiv` chosen from the list → saved; `Mars/Base` sent to the API → 422 at `timeZone`; a link `https://maps.app.goo.gl/…` → saved with its coordinates and the map shows on the hotel's page; `https://example.com` → 422 at `mapLink`; three photos chosen at once, one of them larger than `photos.maxUploadBytes` → the two others are added, the third shows its error; reorder them and press Save → the hotel's page shows the new cover; leave the form after a change → asked first; delete a room with a `CONFIRMED` booking → 409 (BKG-RES-003); delete a room whose bookings are all over → gone from the hotel's page and the search, its `COMPLETED` booking still shows the room's name in My bookings.

### BKG-REV-001 — Reviews

**Statement.** The owner reviews their booking once, after it is `COMPLETED` (after check-out), with no time limit. A review has a rating (an integer from `fields.ratingMin` to `fields.ratingMax`) and a comment (at most `domain.reviews.commentMaxLength` characters), both optional but not both empty; it is published at once (no moderation) and is never changed or deleted. A review of a booking in another state, a second review and an empty one are rejected naming this rule; another owner's booking is not found (BKG-AUTH-001). A booking says whether it has a review. A resource's score is the arithmetic mean of its reviews' ratings on the same scale, shown with one decimal; reviews without a rating do not count; with no rating the score is `null`.

**Why.** A review of a stay that has not happened, or one rewritten after a reply, is not evidence; one score scale everywhere means a guest compares hotels at a glance.

**Learned from.** `reference-backend` (`feedback_service.py`, `schemas/feedbacks.py`) and `reference-frontend` (the feedback dialog: the rated subject with its rating, five stars with "N/5", an apology at a low rating, a comment; its "Update Feedback" and its tabs per subject are not taken); the product owner's decisions of 22.11.2026 (after check-out only, all fields optional, not editable, the 1–5 mean on the hotel pages, no moderation).

**Applies to.** server (the state, the owner, the mean; atomic: one review per booking, a storage constraint) and client (the action only on a completed booking without a review, "Review left" instead of it afterwards, the dialog, the score on the hotel pages).

**Scenario.** A `CONFIRMED` booking → review rejected (BKG-REV-001); `COMPLETED` with 4 stars → accepted, the booking shows "Review left"; a second review → 409; two concurrent first reviews → one accepted; neither rating nor comment → 422; rating `fields.ratingMax` + 1 → 422; a comment of `domain.reviews.commentMaxLength` + 1 characters → 422 (both read from `PRODUCT_CONFIG`; 6 and 501 in the defaults); a hotel with ratings 5 and 4 and one comment without a rating → score 4.5.

### BKG-EVT-001 — Domain events

**Statement.** Every change of a booking emits one domain event of a closed list — `BookingCreated`, `BookingChanged`, `BookingCancelled` (by its owner or staff), `BookingConfirmed`, `BookingCallRequested`, `BookingRejected` (by staff, with the reason) — carrying the booking id, the resource, the period, the actor and the time. The event is written in the same transaction as the change (an outbox) and delivered after the commit by a worker that retries it until it is processed; a change that rolls back leaves no event, and a consumer that fails never blocks or rolls back the booking.

**Why.** An event published before the commit announces a booking that may not exist; one published after it, outside the transaction, is lost when the process stops in between.

**Learned from.** `reference-backend` publishes reservation events to RabbitMQ and `reference-serverless` to SQS, both outside the transaction; `reference-frontend` notifications (`NEW_RESERVATION`, `UPDATED_RESERVATION`, `DELETED_RESERVATION`, by the guest or by the waiter).

**Applies to.** server (the event in the same transaction as the change, a worker that delivers it after the commit).

**Scenario.** A booking created → one `BookingCreated` row in the outbox in the same transaction; the transaction rolled back → no row; the consumer fails once → the event is delivered again and the booking is untouched; a receptionist rejects with a reason → `BookingRejected` with the reason.

### BKG-NTF-001 — Notifications

**Statement.** Each event of BKG-EVT-001 becomes an in-app notification and an e-mail for its recipients: an event the owner caused goes to the staff assigned to the booking's location at the time of the event (read from the assignments, never from the actor or a list kept elsewhere), so every recipient can open the booking it names, an event staff caused goes to the booking's owner (`BookingConfirmed`, `BookingCallRequested`, `BookingRejected` with the reason, and `BookingChanged` or `BookingCancelled` by the front desk); the actor of an event is never notified of it. A role that is never a recipient (an admin) has no notifications at all: its client shows no bell and asks nothing about them. A notification belongs to its recipient only (BKG-AUTH-001): its type, the booking, the resource and the period, its time, and whether it was read. A user reads their own notifications newest first in pages of `domain.pages.notifications`, their unread count, marks one or all of them read; nothing else changes a notification. Delivery is at most once per event and recipient, even when the event is retried.

**Why.** A guest who does not learn that the stay was rejected comes anyway; a front desk that learns of a booking only by reloading a list confirms it late.

**Learned from.** `reference-frontend` (`header/notifications`: a bell with the unread count, a list with the date, the title by type, the place and an unread mark; `GET /notifications`, `PATCH /notifications/{id}`), whose type lived in two places and was compared as strings in the template; the product owner's decision of 22.11.2026 (notifications and e-mail).

**Applies to.** server (the recipients, the owner filter; atomic: one notification per event and recipient, a storage constraint) and client (the bell with the unread count, the list, read and read all, the link to the booking).

**Scenario.** A customer books → each receptionist of that hotel gets one notification and one e-mail, the customer none, a receptionist of another hotel nothing; each recipient opens the booking from it (never 404); the event is retried → still one notification each; a receptionist confirms → the customer gets "Confirmed"; a rejection → the reason is in the notification and the e-mail; another user's notification → 404; read all → the unread count is 0; an admin signs in → no bell and no request about notifications.

### BKG-DESK-001 — The front desk's bookings

**Statement.** Staff see the bookings of their own locations only (BKG-AUTH-001; a receptionist serves one location or several, as `domain.staff.hotelsPerReceptionist` says — `one` or `many`, BKG-STAFF-001): every booking of them until they choose a period (`domain.desk.defaultPeriod`), then the bookings whose stay overlaps it; filtered further by a location (shown only to one who serves several: all of theirs until one is chosen), a unit (room), states and a guest's name or phone, nearest check-in first, in pages. A booking shows its location (to one who serves several), its period and nights, its unit, its party size, its state and whom it is for: a customer (an account: first and last name) or a visitor (no account: first and last name and phone, e.g. one who called) — the phone on a line of its own. On a `REQUESTED` booking staff confirm it (`CONFIRMED`), ask for a call (`NEEDS_CALL`) or reject it with a reason (`REJECTED`); on a `NEEDS_CALL` booking they confirm or reject it; on a `CONFIRMED` or `NEEDS_CALL` booking they change or cancel it by the same rules as its owner (BKG-LC-002: the window, availability without the booking itself, the fields in order, the form filled with the booking's values) except that the location stays the booking's — staff never move a booking to another location, not even to another of theirs (the server refuses it, 403) — and their change keeps the booking's state (BKG-LC-001); a confirmed booking is cancelled, never rejected; the owner is notified (BKG-NTF-001). A notification about a booking opens that booking: the list shows it (the period and the location that hold it), and the list reads again when a new notification about a booking arrives. Staff create a booking at one of their locations for a customer found by e-mail or for a visitor; it starts `CONFIRMED`, its owner is the customer (or none for a visitor) and `createdBy` is the staff member — exactly one of an owner or a visitor's name and phone. A visitor's booking notifies nobody (BKG-NTF-001).

**Why.** The front desk works the bookings of one hotel all day, and half of them come by phone from people without an account; a booking without its guest's name, or one staff cannot change by the guest's rules, is a call nobody can answer.

**Learned from.** `reference-frontend` (`reservations-page` of a waiter: the filter by date, time and table, "You have N reservations", "Create New Reservation" for a Visitor or a Customer, cards with "Customer Jasmine Smith" or "Waiter Alex Caper (Visitor 1)", Cancel and Edit); `reference-backend` (`create_bookings_waiter`), whose staff bookings were stored twice; the product owner's decisions of 22.11.2026.

**Applies to.** server (the location of the staff member, the state changes, the rules of a change, exactly one of an owner or a visitor) and client (the filter, the card, the actions by state, the creation for a customer or a visitor).

**Scenario.** A receptionist of hotel A (and of C too when `domain.staff.hotelsPerReceptionist` is `many`) lists without a period → every booking of their hotels, nearest check-in first; chooses today → only those overlapping today; with two hotels, chooses A → only A's; confirms a `REQUESTED` booking → `CONFIRMED` and its owner is notified; rejects without a reason → 422; creates one for a visitor with a name and phone → `CONFIRMED`, no owner, nobody notified; for a customer by e-mail → owned by the customer; changes a booking less than `domain.stay.changeWindowHours` hours before check-in → rejected (BKG-LC-002); changes a booking of A to a room of a hotel not theirs → 403; reads a booking of hotel B → 404; a booking is made at A → the list shows it without a reload once its notification arrives, and opening the notification shows that booking.

### BKG-STAFF-001 — Staff accounts

**Statement.** Admins manage the staff: they add a receptionist (assigned to one location, or to several when `domain.staff.hotelsPerReceptionist` is `many`) or an admin by e-mail, and a location's form assigns its receptionists (several, chosen from the active ones; a location may have none for a while); the account is `INVITED` and gets a code (DEF-ACC-07) to set a password, then `ACTIVE`. Admins block (`BLOCKED`: cannot sign in, sessions end) and unblock accounts, and move them to the archive (`ARCHIVED`: cannot sign in, never comes back, listed apart), one or many at once. An admin never blocks or archives themselves or the last active admin. The list shows the name, e-mail, role, locations, date added, status and last sign-in, searchable, sortable and filtered by status, in pages.

**Why.** A front desk changes people often; an account that cannot be closed at once, or a product left without an admin, is a security hole.

**Learned from.** `reference-frontend` (`staff-page`: Add waiter by e-mail, role and location, existing and archived users, select many, Block, Unblock, Move to archive with a confirmation, statuses `ACTIVE`, `INVITED`, `BLOCKED`, `ARCHIVED`); the brief (an admin creates receptionist accounts with their hotels); the owner, 23.11.2026: one receptionist may serve several hotels.

**Applies to.** server (the statuses and their changes, the locations of a receptionist — one or several by `domain.staff.hotelsPerReceptionist` —, the last admin; atomic: one account per e-mail) and client (the table, the selection and its actions, a confirmation before each of them — DEF-UI-14).

**Scenario.** Add a receptionist without a hotel → 422; with `domain.staff.hotelsPerReceptionist` `one`: add one for hotel A → they see A's bookings, a second hotel → 422; with `many`: add one for hotels A and C → they see the bookings of both, and assigning them in hotel B's form → they see B's too; add an existing e-mail → 409; block a receptionist → their next request is 401; archive the last active admin → rejected naming this rule; unblock an archived account → rejected.

### BKG-RPT-001 — Reports

**Statement.** Admins build reports for a period (not later than today, in each location's time zone), for all locations or one: **staff** — per receptionist, how many bookings they confirmed, rejected, asked to call and created for guests; **locations** — per location, the bookings created, the nights and the revenue of `CONFIRMED`, `IN_PROGRESS` and `COMPLETED` bookings, and the mean of the reviews' ratings left in the period (BKG-REV-001). A report is a table, downloadable as CSV (PDF and Excel later, generated by the server); a report with no booking and no action in its period is empty even when it has a row of zeros for every location or receptionist: it says there is no data instead of the table, and there is nothing to download.

**Why.** An owner who cannot see who works the desk and what each hotel earns runs the chain blind.

**Learned from.** `reference-frontend` (`reports-page`: the location, the report type as a tree — all waiters, a waiter, staff performance —, the period, Generate report, the table and Download in PDF, Excel or CSV; `GET /reports`), whose period was in the browser's time zone.

**Applies to.** server (the counts and sums, the period in each location's zone, admins only) and client (the form, the table, the downloads).

**Scenario.** A receptionist who confirmed 3 and rejected 1 booking this week → 3 and 1; a booking cancelled after its confirmation still counts as confirmed by them; hotel A's revenue counts only active and completed bookings; a period ending tomorrow → 422; a receptionist asks for a report → 403.
