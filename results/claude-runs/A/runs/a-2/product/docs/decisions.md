# Decisions

Decisions taken where the brief and the decision sheet say nothing. Each names what was decided and why.
The product's values live in one place, `product.variables.yaml` (served to the frontend at `GET /api/config`).

## Product values (`product.variables.yaml`)

| Path | Value | Why |
| --- | --- | --- |
| `identity.name`, `identity.locale`, `identity.currency` | YourChoice, `uk-UA`, `UAH` (₴) | Decision sheet. |
| `domain.staff.hotelsPerReceptionist` | 1 | Decision sheet: a receptionist works at one hotel. |
| `domain.stay.changeWindowHours` | 24 | A common hotel policy: the hotel still has a day to resell the room. |
| `domain.stay.windowDays` | 365 | Bookings a year ahead cover every season without stale inventory. |
| `domain.stay.maxNights` | 30 | A month; longer stays are contracts, not bookings. |
| `domain.stay.maxGuestsPerRoom` | 8 | The largest room in the chain's catalogue; bounds the guests selects. |
| `domain.pages.hotels` | 12 | Divides into rows of 2, 3 and 4 cards. |
| `domain.pages.bookings` | 20 | A shift's worth of bookings on one desk page. |
| `domain.home.popularHotels` | 6 | Two rows on the home page. |
| `fields.ratingMin`–`fields.ratingMax` | 1–5 | The usual star scale. |
| `accounts.confirmationCodeDigits` | 6 | Factory default DEF-ACC-07. |
| Code lifetime / attempts | 15 minutes / 5 attempts | Long enough to read the letter; few enough to stop guessing. |
| Password rules | 8–72 characters, at least one letter and one digit | No reference rules were provided in the repository; this is the common baseline (72 is the bcrypt-compatible limit). Applied the same in the backend, the frontend schemas and QA. **To be confirmed by the owner.** |
| Session lifetime | 7 days | A week of staying signed in on one's own device. |
| Photo size | up to 5 MB, JPEG / PNG / WebP | Phone photos fit; formats every browser shows. |
| Amenities and room categories | A fixed catalogue in the variables | The hotel list filters by amenities, so they must be a known list. |

## Accounts and sign-in

- **Sessions are opaque bearer tokens** (random 256-bit, stored as SHA-256 hashes in `sessions`) kept in the browser's `localStorage`. No cookie plugin is installed and adding packages was not allowed; bearer tokens also avoid CSRF. Blocking, archiving, a password reset or a password change revokes sessions (a password change keeps the current device).
- **Passwords** are hashed with Node's `scrypt` (no extra packages).
- **E-mail confirmation**: a registered customer cannot sign in until the code is entered; signing in with an unconfirmed address sends a new code and opens the confirmation page.
- **Staff accounts** are created by an admin without a password; the invitation letter carries a code, and the person sets a password on the «Встановити пароль» page (the same flow serves a forgotten password).
- **E-mail change** asks for the current password and only takes effect after the code sent to the new address is entered.
- **The first admin** is created at the first start of the backend from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (defaults `admin@yourchoice.ua` / `Admin12345` — change them in production).
- **E-mail format**: one regular expression (letters, digits and `._%+-` before `@`, dot-separated labels, a TLD of 2+ letters), the same in `backend/src/core/validation.ts` and `frontend/src/app/core/validation/email.ts`. Internationalised addresses are not accepted in this release.
- The API ignores unknown fields (a `role` or `portal` sent at sign-in has no effect); validation errors answer 422 with field errors.

## Bookings

- **No double bookings** is guaranteed by PostgreSQL: an exclusion constraint on `(room_id, daterange(check_in, check_out))` for bookings that hold the room (`pending`, `confirmed`, `call_requested`). Concurrent requests for the same room and night: exactly one succeeds, the others get 409.
- **States**: `pending` (не підтверджено) → `confirmed`, `call_requested` or `rejected` (with a reason); `cancelled` by the customer or the desk. A booking waiting for a call can still be confirmed or rejected.
- **The change window** closes `changeWindowHours` before the hotel's check-in time on the check-in date, in the hotel's time zone. The desk is not bound by it; it may change or cancel a booking until the stay has ended.
- **A customer's change** may move the booking to another city, hotel, room, dates or number of guests; the price is recalculated from the new room and the booking waits for confirmation again. **The desk's change** keeps the hotel and leaves the booking confirmed.
- **The phone**: a customer without a phone gives it in the booking dialog; it is saved to the profile.
- **Desk bookings** are confirmed at once. For a customer the desk enters the account's e-mail; for a visitor without an account a name and a phone (e-mail optional — then the visitor gets letters).
- **Prices** are whole hryvnias per night, copied into the booking when it is made or changed, so later price changes do not alter existing bookings.
- **Number of rooms** in the hotel page search: each booking is one room; asking for *N* rooms for *G* guests shows rooms that fit ⌈G/N⌉ guests.
- **Hotels without an active room** are not listed in the hotel list (they have no price «from»); their pages still open.
- **Popularity** is the number of non-rejected, non-cancelled bookings made in the last 365 days.
- **Tabs of «Мої бронювання»**: upcoming (the check-out date is after the hotel's today), past (on or after check-out), cancelled (cancelled and rejected).

## Reviews

- A review is possible for a **confirmed** booking from its check-out date (hotel's today); one per booking, no edits, published at once.
- Stars and comment are each optional, but **at least one** of them is required: an empty review carries nothing.
- The hotel score is the mean of the stars of its reviews that have stars.

## Notifications

- Each notification is stored for the bell and sent as a letter through the mail stub (`backend/var/mail.log`, one JSON line per letter, and the server log).
- The bell polls the unread count every `domain.notifications.pollSeconds` seconds (30); a new count reloads the open bookings list or desk.
- After a customer moves a booking to another hotel, the desks of both hotels are told.

## Reports

- **Nights and revenue** belong to the period of the stay (decision sheet): the nights of confirmed bookings that fall inside the period and their share of the price.
- **Hotel report**: confirmed bookings, nights, revenue, occupancy (nights ÷ (active rooms × days)), bookings cancelled and rejected whose stay touches the period, reviews written in the period and their mean stars.
- **Receptionist report**: actions counted by the date they happened (in the hotel's time zone) — bookings created, confirmed, calls requested, rejected, changed, cancelled — plus the nights and revenue of confirmed stays in the period that the receptionist last confirmed, made or changed.
- **CSV**: RFC 4180, comma-separated, UTF-8 with a byte order mark so spreadsheet programs read Cyrillic correctly. PDF and Excel are later (brief).

## Photos and mail

- Photos go through the `Storage` interface (`backend/src/core/storage.ts`); `LocalDiskStorage` keeps them in `backend/var/uploads`. The format is checked by the file's first bytes, not by the declared type. Photos are uploaded as the raw image body (no multipart package is installed).
- The `Mailer` interface has the `LogMailer` stub now; a real mail service replaces it in `server.ts`.

## Frontend

- **Fonts**: the brand file names Montserrat; it is used when installed, with system fallbacks. It is not loaded from Google Fonts, so the app works offline and sends no visitor data to a third party.
- **Colours**: black `#0a0a0a`, white, neutral greys; errors in a dark red `#b42318` — the one colour exception, because an error must stand out (it is also announced with text and `aria-invalid`). Booking states differ by shape (dashed, filled, grey, struck through) as well as by words.
- **Corners** are square everywhere; dialog and drawer backdrops and the overlays over photos use a 1 px blur.
- **Labels** are hidden: placeholders name the fields, `aria-label` keeps the names for screen readers; numbers are chosen from selects that show their units («2 гості», «1 номер») or typed into fields with suffixes («від 1 700 ₴ за ніч»).
- **Logo and favicon**: an original SVG mark (a «Y» in a square) with the word YourChoice: `frontend/public/brand/logo.svg`, `frontend/public/favicon.svg`.
- `frontend/public/brand/product-values.json` (generated by the Factory, «never edit by hand») still says «Hotel Booking»; it is not read by the app — the name comes from `product.variables.yaml`.
- The admin has no bookings area (decision sheet); the hotel page's Book button is shown to guests and customers only.
- In production the frontend expects the API on the same origin under `/api` (`environment.prod.ts`); in development it calls `http://localhost:3311`.

## Tooling

- No dependency or existing tool configuration file was changed. Missing configuration files the existing scripts need were added: `backend/eslint.config.js`, `backend/vitest.config.ts` (test files share one database, so they run one after another), `frontend/eslint.config.js`, `qa/playwright.config.ts`, `qa/tsconfig.json`, `qa/eslint.config.js`, and `.prettierrc.json` in each project.
- `package.json` scripts could not be extended, so migrations run at backend start, and the demo data is a script run directly: `node --experimental-transform-types scripts/seed-demo.ts`.
- `yaml` (a backend devDependency) reads `product.variables.yaml` at runtime; it is installed with the project's dependencies.
- `frontend/src/environments/primeui-license.ts` is git-ignored (the owner's key); `primeui-license.example.ts` shows its shape for a fresh clone.
