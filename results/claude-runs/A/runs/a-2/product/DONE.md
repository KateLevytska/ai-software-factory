# YourChoice — first release

A web application of the YourChoice hotel chain: guests find a free room for their dates and book it; receptionists handle the bookings of their hotel; admins manage staff, hotels and rooms and build reports. The UI is in Ukrainian, prices are in hryvnias (₴). Decisions taken where the brief and the decision sheet were silent are in [`docs/decisions.md`](docs/decisions.md).

## What is implemented

**Guests and customers**
- Home page with the owner's hero photo, a stay search (city or hotel, dates, guests) and popular hotels.
- Hotel list for everyone: search by city or hotel name, dates and guests; filters by price per night and amenities; sorting by popularity or price; 12 per page; each card shows the price «від … ₴ за ніч» and links to the hotel page keeping the dates and guests.
- Hotel page: photo gallery, about, amenities, check-in/out times, score and reviews; a search of free rooms (dates, guests, number of rooms, category) with the price per night and for the stay; room details in a dialog with «Забронювати».
- A visitor who books is sent to `/login` (or registration) and comes back to the same hotel, dates and room with the booking dialog open.
- Booking: a summary, the guests, and the phone if the account has none (saved to the profile). The booking waits for the hotel.
- «Мої бронювання» (in the profile): upcoming, past and cancelled, with their state, the rejection reason, changes (city, hotel, dates, guests, room — then it waits for the hotel again) and cancellation until 24 hours before check-in, and one review per stay after check-out (stars and/or comment, not editable, published at once; the hotel score is the mean of the stars).

**Accounts**
- One sign-in page `/login` for every role; the client sends only the e-mail and the password; the server returns the role and the app opens its area (customer → bookings, receptionist → desk, admin → staff). Every protected API operation checks the account's role itself.
- Registration with first and last name, e-mail, password and its confirmation; the e-mail is confirmed with a 6-digit code. Sign-out. «Встановити пароль» with a code for a forgotten password and for new staff.
- Every e-mail field validates the agreed format with one reusable regular expression in its Signal Forms schema (no request is sent for an invalid one); the API validates the same format and answers 422 with an `email` field error.
- Profile for every role: photo, names with the role, e-mail change confirmed by a code sent to the new address, phone, password change.

**Front desk** (`/desk`, receptionists of one hotel)
- Every booking of the hotel with filters by period, room, state and guest; cards with dates, room, guests and whom the booking is for (a customer or a visitor without an account).
- «Підтвердити» on a new booking, «Попросити дзвінок» and «Відхилити з причиною» in its menu; «Змінити» (hotel fixed, stays confirmed) and «Скасувати» on confirmed bookings and those waiting for a call; a new booking for a customer (by e-mail) or for a visitor.

**Admin** (`/admin/...`)
- Staff: add receptionists (each to a hotel) and admins by e-mail (they get an invitation code), block, unblock, archive, resend the invitation.
- Hotels and rooms: create and edit hotels (time zone, check-in/out times, amenities), photos, rooms (category, capacity, price, photos, open/closed).
- Reports for a period, per hotel and per receptionist, on screen and as CSV files built by the server. Nights and revenue belong to the period of the stay.
- The first admin account is created at the first start of the backend.

**Everywhere**
- Notifications in the app (a bell with the unread count) and by e-mail: customers' new, changed and cancelled bookings go to the hotel's receptionists; the hotel's confirmations, requests to call, rejections with the reason, changes, cancellations and bookings made for a customer go to the customer.
- No double bookings: a PostgreSQL exclusion constraint makes it impossible for two active bookings to hold one room for one night, even under simultaneous requests.
- Each hotel has its own time zone; «today», the change deadline and check-out are the hotel's.
- Photos go through one `Storage` interface (local disk now); e-mail goes through a `Mailer` stub that logs every letter.
- Black-and-white, square design with the owner's photos, an SVG logo and favicon; works on desktop and phone (menu drawer on small screens).

## How to run

Requirements: Node 24, the PostgreSQL container from `backend/docker-compose.yml` (`npm --prefix backend run db:up`), dependencies installed (already done in this repository).

```bash
# 1. The API on http://localhost:3311 — creates the tables and the first admin at start.
cd backend && npm start
#    Optional demo data (5 hotels with rooms and photos, a receptionist per hotel, a customer):
node --experimental-transform-types scripts/seed-demo.ts

# 2. The web app on http://localhost:4411
cd frontend && npm start
```

Accounts:

| Role | E-mail | Password |
| --- | --- | --- |
| Admin (always) | `admin@yourchoice.ua` | `Admin12345` (set `ADMIN_EMAIL` / `ADMIN_PASSWORD` before the first start to change) |
| Receptionists (demo data) | `desk.kyiv@`, `desk.lviv@`, `desk.odesa@`, `desk.yaremche@`, `desk.chernivtsi@yourchoice.ua` | `Desk12345` |
| Customer (demo data) | `guest@yourchoice.ua` | `Guest12345` |

Letters (codes and notifications) are written to `backend/var/mail.log`, one JSON line per letter, and to the server log. Uploaded photos are kept in `backend/var/uploads`.

On a fresh clone, copy `frontend/src/environments/primeui-license.example.ts` to `primeui-license.ts` and put the PrimeUI key there (the file is git-ignored).

## Checks and tests (all passing at the time of writing)

| Project | Command | Result |
| --- | --- | --- |
| backend | `npm run typecheck`, `npm run lint`, `npm run format:check` | clean |
| backend | `npm test` (Vitest; unit tests and API tests in-process against the `hotel_test` database) | 74 passed; coverage 88 % statements, 92 % lines |
| frontend | `npm run lint`, `npm run format:check` | clean |
| frontend | `npm run test:ci` (Vitest through the Angular builder) | 25 passed |
| frontend | `npm run build` (production) | builds; initial bundle 625 kB, within budget |
| qa | `npm run lint` (ESLint and `tsc`), `npm run format:check` | clean |
| qa | `npx playwright test` (starts or reuses the backend and the frontend) | 33 passed: 20 API, 12 browser (desktop Chrome), 1 phone |

What QA proves, among others: malformed e-mails send no request from the forms and are rejected with 422 by direct API calls (login included); every role signs in at `/login` with only an e-mail and a password, and the role in the response drives navigation; each protected area refuses guests (401) and other roles (403); of simultaneous bookings of one room and night exactly one succeeds; the full journey from the hotel list through sign-in back to the room, booking, the desk's confirmation and the customer's bell.

## Known gaps

- **Password rules** (8–72 characters, a letter and a digit) were chosen by the team: no reference rules were in the repository. The owner should confirm them (`product.variables.yaml` → `accounts.password`, plus the letter-and-digit rule in `backend/src/core/validation.ts` and `frontend/src/app/core/validation/rules.ts`).
- **No rate limiting** on sign-in and code endpoints (no package for it was available); codes are limited to 5 attempts each and expire in 15 minutes.
- **Not in this release** (brief): payments, channel managers, loyalty; PDF and Excel reports; a real mail service and S3 storage (the interfaces are ready).
- Hotels and rooms cannot be deleted (a room can be closed for booking); a receptionist cannot be moved to another hotel (archive and add again).
- The bell refreshes by polling every 30 seconds, not by push.
- E-mail addresses with non-Latin characters are not accepted by the agreed format.
- The Montserrat font is used only when installed on the device (no external font loading).
