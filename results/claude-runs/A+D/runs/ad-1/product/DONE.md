# DONE — first release of YourChoice

The first release of `docs/owner/brief.md`, with the owner's answers of `docs/owner/decision-sheet.md`. The tasks and their acceptance criteria are in `docs/product/backlog.md`; every decision the brief and the sheet left open is in `docs/decisions.md` (D-01 … D-54).

## What is implemented

**Everyone**
- Home page: the banner with the search and the popular hotels (ranked by bookings of the last 30 days, the rooms free tonight).
- Hotels list (`/hotels`): search by a city or a hotel, the stay and the guests; filters by the price per night and amenities (no stars filter); sort by popularity or price; pages; each card with its price from and a link that keeps the stay. Everything lives in the URL.
- A hotel's page: photos, about, amenities, score, map link, and a search of its free rooms (dates, guests, rooms, category). Each room shows its price per night and for the stay; its details open in a dialog with Book. A visitor who books is asked to sign in or register and comes back to the same hotel and stay.
- One sign-in page `/login` for every role (only the e-mail and the password are sent; the role comes from the server and picks the area). Registration, e-mail confirmation with a 6-digit code, password reset by code, invitation acceptance for staff. Wrong passwords show the attempts left; repeated failures lock sign-in for a while.

**Customer**
- Booking a free room (a phone asked only when the account has none). A booking waits for the hotel.
- Profile: photo (compressed in the browser), name with the role, e-mail with its confirmation and a code-confirmed change, phone, password.
- My bookings by tab (upcoming, past, cancelled) with states and only the actions the state allows: change (city, guests, dates, hotel, room — it waits for confirmation again) and cancel until `domain.stay.changeWindowHours` before check-in, details, one review (stars and comment, both optional) after check-out.
- Notifications: the bell with the unread count, the list, mark read; e-mails through the logging stub.

**Receptionist** (`/reception`)
- Every booking of their hotel, filtered by a period (past days allowed), the room, the states and a guest's name or phone; cards say whom the booking is for (customer or visitor) with the phone.
- Confirm, ask to call, reject with a reason, change (hotel fixed, stays confirmed) and cancel — each asked first. A booking for a visitor or a registered customer, confirmed at once. New notifications reload the list; a notification opens its booking.

**Admin**
- Hotels and rooms: a hotel's fields, time zone (from the list), Google Maps link (read into coordinates), receptionists, several photos at once with progress and errors, reorder and remove, all saved by one Save; rooms with features and photos in a dialog; delete asked first and refused while bookings are not over; leaving a form with changes asks first.
- Staff: staff and archive tabs, a table with search, status filter, sort and pages; invite a receptionist of a hotel or an admin; block, unblock, archive (enabled only when they apply to every selected account, asked first naming the e-mails).
- Reports for a period up to today: per hotel (bookings, nights, revenue, mean rating) and per receptionist (confirmations, rejections, calls asked, bookings made), filtered by hotel, as a table with CSV download; an empty period says so and Download is off.
- The first admin exists after installation (`npm run setup`).

**Under the hood**: double bookings are impossible (a PostgreSQL exclusion constraint plus translated conflicts, tested with parallel requests); hotel dates in each hotel's time zone; prices in UAH fixed at booking time; every booking change writes an event in the same transaction (outbox) delivered by a worker as notifications and e-mails; photos behind one storage interface (local disk now); a test-support API only with `ENABLE_TEST_SUPPORT=1`.

## How to run

Ports are those of the repository's configuration: API on **3312**, web client on **4412** (`backend/.env`, `frontend/src/environments/environment.ts`, `frontend/angular.json`).

```bash
# database (PostgreSQL 17 in Docker, port 5512)
cd backend && npm run db:up
# schema, then the first admin and the demo hotels (ADMIN_EMAIL / ADMIN_PASSWORD / SEED_DEMO_DATA in .env)
npm run migrate && npm run setup
npm start                       # API on http://localhost:3312

cd ../frontend && npm start     # web client on http://localhost:4412
```

Demo accounts after `npm run setup` with `SEED_DEMO_DATA=1`: the admin of `ADMIN_EMAIL`, `reception@yourchoice.ua` and `guest@yourchoice.ua` with the demo password of `.env` (`DEMO_PASSWORD`).

QA suites (the product running with `ENABLE_TEST_SUPPORT=1`; they create and remove their own data):

```bash
cd qa
API_URL=http://localhost:3312 BASE_URL=http://localhost:4412 npm run test:api
API_URL=http://localhost:3312 BASE_URL=http://localhost:4412 npm run test:e2e
API_URL=http://localhost:3312 BASE_URL=http://localhost:4412 npx playwright test --project=sessions   # role sessions for the design review
```

## Checks and tests — all passing

| Layer | Gate | Result |
| --- | --- | --- |
| backend | `npm run typecheck`, `npm run lint`, `npm run format:check` | pass |
| backend | `npm run check:conventions` | 35 checks, 0 findings |
| backend | `npm run migrate:check` | every migration applies, reverts and re-applies |
| backend | `npm run check:contract -- --require-all` | 0 failures, 0 pending operations |
| backend | `npm run test:ci` | 16 files, **121 tests** pass; coverage 96.4 % statements, 84.5 % branches, 98.2 % lines |
| frontend | `npm run lint`, `npm run format:check`, `npm run build` | pass |
| frontend | `npm run check:conventions` | 65 checks, 0 findings |
| frontend | `npm run test:ci` | 187 files, **432 tests** pass; coverage 92.2 % statements, 93.7 % lines |
| qa | `npm run lint` (ESLint + tsc), `npm run format:check` | pass |
| qa | `npm run check:conventions` | 26 checks, 0 findings |
| qa | `test:api` | **92 tests** pass |
| qa | `test:e2e` | **18 journeys** pass; `sessions` 3 pass |

The QA suites and the browser checks were run against the product started on ports 3413 (API) and 4613 (web client), because another project on this machine was occupying 3312 and 4412 at the time; the code and the committed configuration use 3312/4412.

## Known gaps and notes

- **The desk's filter is not kept in the URL** (the staff-desk pattern asks for it): a reload of `/reception` resets the filter to every booking. The hotels list does keep its search in the URL.
- **Clauses that need the product's clock moved** (a review after check-out, the change window closing two hours before check-in, a stay becoming completed) and the full sign-in lockout are proved by the backend's tests (`backend/test`), not by the QA suites: moving the clock or locking the runner's address would disturb every suite running at once. QA proves the refusal of a review before check-out and the 401 with the attempts left.
- **PDF and Excel reports** come later from the server (`docs/decisions.md` D-41); CSV is built in the browser from the table.
- **E-mail** goes through a stub that logs it (and keeps the latest for `/test/mails`); **photos** are on the local disk behind the `FileStorage` interface (S3 later), as the brief says.
- No clickable mockups were produced (D-01): screens follow the stack's page patterns directly.
- Once, a full backend run with coverage reported one failing test that did not reproduce in five further runs (with and without coverage); its name was not captured. If it reappears it is most likely a timing-sensitive test.
