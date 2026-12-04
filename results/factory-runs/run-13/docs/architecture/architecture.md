# Architecture

How the approved specification (`docs/product/specification.md`) is built. The API is `contracts/openapi.yaml`, the storage `data-model.md`. Values are named by their variable's path.

## Components

| Component | Is | Talks to |
| --- | --- | --- |
| Web client (`frontend/`) | Angular SPA; one lazy area per actor: public pages, auth, profile, reception, admin | API over HTTP; the polling of `GET /notifications/unread` |
| API (`backend/`) | Fastify; one plugin per feature: `auth`, `me`, `hotels`, `bookings`, `desk`, `notifications`, `photos`, `admin-hotels`, `admin-rooms`, `admin-staff`, `reports`, `test-support` | PostgreSQL, the storage, the mailer |
| Delivery worker | Part of the API process: takes `booking_events`, writes notifications, sends e-mails | PostgreSQL, the mailer |
| Photo storage | One interface (`put`, `get`, `remove` by key); the local disk behind it | the disk |
| Mailer | One interface (`send`); the stub behind it writes the log | — |
| Map links | One interface: the coordinates of a Google Maps link | the network, for a short link only |

## Decisions

- **Sessions.** The access token names its session; each protected request reads the session and its account, so an ended session or a blocked account is 401 at once. Refresh tokens are used once. Session times, the lockout and the worker's retries run on the real clock; everything else on the product's clock.
- **Sign-in.** 403 means one thing, an unconfirmed e-mail. A blocked, archived or invited account is answered as wrong credentials. `X-Sign-In-Attempts-Left` and `Retry-After` carry the numbers of the client's own texts; CORS exposes both headers.
- **Codes.** One kind of code for all four purposes: `accounts.confirmationCodeDigits` digits, hashed, 15 minutes, once, `security.lockout.failedSignIns` wrong tries.
- **Roles.** A role that may not use an operation is 403; a record outside the role's reach is 404; at the desk a room of another hotel in a create or a change is 403. An admin is 403 on `/bookings`, `/desk` and `/notifications` (the owner's decision Q-9).
- **What is offered is the server's answer.** `canChange`, `canCancel`, `canReview` and `actions` come with the booking; the client counts no window.
- **Customer's move to another hotel.** The event belongs to the booking's hotel after the change, whose receptionists are notified. A receptionist's notifications are read through the hotels they serve now, so none leads to a 404.
- **A booking by the desk for a customer** notifies the customer in the app and by e-mail (the owner's decision Q-12); for a visitor the event is written and has no recipient.
- **Hotels report.** Nights and revenue by the nights inside the period (the owner's decision Q-11); bookings created and reviews by their day in the hotel's zone. All hotels: the period may not end after today in any of their zones.
- **Staff report.** Counts come from `booking_events` by actor, so a later cancellation changes none. Rows: the receptionists not archived, and the archived ones with an action in the period.
- **CSV** is made by the client from the rows it shows; disabled when the report is `empty`.
- **Photos.** The browser makes the three widths with `encodePhotoForUpload` (`photos.maxSidePx` replaced by each of `photos.srcsetWidths`), sends the large one (`POST /admin/photos`), then the others; the form keeps ids and its one save sends their order. The API takes raw bytes (no multipart), judges the type by the first bytes, removes the metadata of the container (EXIF, XMP) and, having no image library, resizes nothing: a missing rendition is answered with the large one. A photo no save took within a day is removed by the worker, a photo dropped by a save after it.
- **Map link.** Only hosts of Google Maps; a short link is followed once with a timeout, its target again only of those hosts (no request to any other address). The network call is before the transaction. The client draws the map from the coordinates.
- **Closed lists.** Amenities are the contract's enum; room features and the buckets of rooms are read from `PRODUCT_CONFIG`; time zones from `Intl.supportedValuesOf('timeZone')` on both sides.
- **Unknown parameters are 422.** The API's validator is set not to remove additional properties, and every query and body schema forbids them.
- **Popularity** (home and list) is one query: the bookings made in the last 30 days, REJECTED and CANCELLED left out.
- **New notifications.** The bell polls `GET /notifications/unread` while a customer or a receptionist is signed in (every 15 seconds, paused in a hidden tab); a changed `latestId` makes `/reception` read its list again.
- **Installation.** `scripts/setup.ts` creates one ACTIVE admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD` of the environment when there is no admin; the password is checked by BKG-AUTH-003.

## Where the rules hold

| Rule | Server | Storage |
| --- | --- | --- |
| BKG-INV-001 | free rooms, create, change | `ex_bookings_room_stay` |
| BKG-INV-002 | create, change, the room's form | `ck_bookings_guests`, `ck_rooms_capacity` |
| BKG-INV-003, BKG-INV-004 | the one check of a stay | `ck_bookings_stay` |
| BKG-LC-001, BKG-LC-002 | the one state machine of a booking | `ck_bookings_status`, `ck_bookings_rejection` |
| BKG-AUTH-001, BKG-DESK-001 | role check of the route, owner or hotel filter of the query | `ck_bookings_guest` |
| BKG-AUTH-002, BKG-AUTH-003 | the shared formats | — |
| BKG-HOME-001, BKG-RES-001, BKG-RES-002 | `hotels` | — |
| BKG-RES-003 | `admin-hotels`, `admin-rooms` | checks, positions of the photos |
| BKG-REV-001 | `bookings` | `uq_reviews_booking`, `ck_reviews_content` |
| BKG-EVT-001 | every change of a booking | `fk_booking_events_booking`, same transaction |
| BKG-NTF-001 | the worker, `notifications` | `uq_notifications_event_recipient`, `uq_email_deliveries_event_recipient` |
| BKG-STAFF-001 | `admin-staff`, the hotel's receptionists | `uq_users_email`, `pk_hotel_receptionists` |
| BKG-RPT-001 | `reports` | — |

Client-only parts of use cases (no operation of their own): the banner and the shell (UC-1), the URL state of the search (UC-2), the sign-in dialog and the return path (UC-3, UC-5), the confirmations (DEF-UI-14), the CSV file (UC-22).

## Shared building blocks

A screen task uses these and builds no second copy. "Design system build" is the designer's components in `shared/ui`; "skeleton" exists already.

### Client

| Block | Used by | Lives in |
| --- | --- | --- |
| Product values and locale, rule ids, public brand files | all | skeleton `core/config` |
| API base URL, API paths | all | skeleton `core/http` |
| A request's state, its errors at fields, the description of a failed request | all | skeleton `core/errors` |
| Route names and URLs | all | skeleton `core/routing` |
| Photo compression | UC-12, UC-19, UC-20 | skeleton `core/media` |
| Session store, token interceptor, refresh, guards by role, return path | UC-3, UC-4, UC-5 and every protected screen | `core/auth`, the sign-in task (UC-5), first |
| Shell: header with the role's menu, user menu, footer | all but sign-in and registration | `core/layout`, the theme and shell task |
| Fields (text, e-mail, password with toggle, text area, select, multiselect, stepper), buttons, code field | all forms | Design system build |
| Password requirements and strength | UC-4, UC-6, UC-12, UC-21 | Design system build |
| Validators of e-mail, password, name, phone | UC-4 … UC-7, UC-12, UC-18, UC-21 | `shared/validators`, the sign-in task (UC-5) |
| Code step (enter, request a new one) | UC-4, UC-6, UC-12, UC-21 | `shared/auth-code`, the registration task (UC-4) |
| Date range field with the stay's rules; the period of the desk and the reports | UC-2, UC-3, UC-9, UC-15, UC-17, UC-18, UC-22 | Design system build (the field); `shared/stay` (the rules of a stay), the hotels list task (UC-2) |
| Today in a zone, count of nights, words of a stay's dates | UC-2, UC-3, UC-8, UC-9, UC-13 … UC-18, UC-22 | `shared/stay`, the hotels list task (UC-2) |
| Price formatter (`Money`, the price of a stay) | UC-2, UC-3, UC-8, UC-9, UC-15, UC-17 … UC-20, UC-22 | `shared/price`, the hotels list task (UC-2) |
| Photo with `srcset` and the default picture | UC-1 … UC-3, UC-8, UC-12, UC-19, UC-20 | Design system build; the API path of a photo through `core/http` |
| Photos queue (choose, order, remove, progress, errors) and the upload of the widths | UC-19, UC-20 | Design system build (the look); `shared/photos`, the hotel form task (UC-19) |
| Page preloader, skeleton cards, empty and error states, pager, toast | all lists | Design system build |
| Confirmation dialog | UC-9, UC-10, UC-16, UC-17, UC-19 … UC-21 | Design system build |
| Question before leaving with unsaved changes | UC-19, UC-20 | `shared/unsaved-changes`, the hotel form task (UC-19) |
| Photo backdrop of the pages | UC-1 … UC-6, UC-8, UC-12, UC-15, UC-19 … UC-22 | Design system build |
| Words of states, amenities, features, categories, roles | UC-2, UC-3, UC-8, UC-13 … UC-22 | `shared/labels`, the task that needs a list first; one file per list |
| Cascading form of a change | UC-9, UC-17 (hotel fixed) | `shared/booking-form`, the task of UC-9 |
| Phone question | UC-7 | stays in its feature |
| Bell and list of notifications | UC-13, UC-14 | `core/notifications`, the notifications task |

### Server

| Block | Used by | Lives in |
| --- | --- | --- |
| Problem body, domain errors, error handler | all | skeleton `core/errors.ts`; a domain error that also names fields (`errors`) and a 429 are added by the sign-in task (UC-5), first |
| Product's clock: now and today in a zone, settable with test support | all rules of dates | skeleton `core/clock.ts`, extended with `now` by the test support task |
| Principal, role check, sessions | all protected operations | skeleton `core/security.ts`, extended by the sign-in task (UC-5) |
| Formats of e-mail, password, name, phone | UC-4 … UC-7, UC-12, UC-18, UC-21 | `core/formats.ts`, the sign-in task (UC-5) |
| E-mail codes | UC-4, UC-6, UC-12, UC-21 | feature `auth`, the registration task (UC-4) |
| Mailer and its stub | UC-4, UC-6, UC-12, UC-13, UC-14, UC-21 | `core/mailer.ts`, the registration task (UC-4) |
| Check of a stay, count of nights, price of a stay | UC-2, UC-3, UC-7, UC-9, UC-17, UC-18 | `core/stay.ts`, the free rooms task (UC-3) |
| Free rooms of a stay, with a booking left out | UC-1 … UC-3, UC-7, UC-9, UC-17 | feature `hotels` repository, the free rooms task (UC-3) |
| Derived state (one SQL expression, one function), state machine, change window | UC-7 … UC-11, UC-15 … UC-17, UC-19, UC-20, UC-22 | feature `bookings`, the booking task (UC-7) |
| Outbox: writing an event in the caller's transaction | UC-7, UC-9, UC-10, UC-16 … UC-18 | feature `bookings`, the booking task (UC-7); the worker, the notifications task |
| Photo storage, judging the bytes, removing metadata | UC-12, UC-19, UC-20 | `core/photos`, the photos task |
| Page of a list (`items`, `total`, `page`, `size`), part-of-text search | all lists | `core/page.ts`, the hotels list task (UC-2) |
| Money (`amount`, `currency`) | UC-2, UC-3, UC-7, UC-8, UC-15, UC-20, UC-22 | `core/money.ts`, the free rooms task (UC-3) |

## Test support

Registered only with `TEST_SUPPORT` (the API's `enableTestSupport`, environment `ENABLE_TEST_SUPPORT`; a production API with it does not start). One prefix, `/test/`.

| Need | Operation |
| --- | --- |
| A signed-in user of any role and state | `POST /test/users` |
| A stay that ended, a booking made earlier, without moving the clock | `POST /test/bookings` |
| The code or the text of an e-mail | `GET /test/emails` |
| A delivery that fails and is retried | `POST /test/delivery-failures` |
| A short Google Maps link without the network | `POST /test/map-links` |
| Another now | `PUT /test/clock`, `DELETE /test/clock` |
| The counts of failed sign-ins forgotten | `DELETE /test/sign-in-lockouts` |
| Removal of what a test made, of everything marked | `POST /test/cleanup`, `POST /test/sweep` |

A test's records have names that start `QA ` and e-mails of `qa.example.com`. A hotel or a user is removed with everything that depends on it, whoever made it.
