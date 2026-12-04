# Decisions

Where the brief (`docs/owner/brief.md`) and the decision sheet (`docs/owner/decision-sheet.md`) say nothing, the team decided as below. Each entry says what was decided and why. Values (limits, page sizes, the currency) are never repeated here: they live in `product.variables.yaml` and the Factory defaults, read through `PRODUCT_CONFIG`.

## Process and repository

- **D-01 · One team plays every Factory role.** There was no separate analyst, architect or designer run: the backlog with its acceptance criteria (`docs/product/backlog.md`), the contract (`contracts/openapi.yaml`), the brand and the code were written in one pass. There are no clickable mockups in `frontend/public/mockups/`; the screens follow the page patterns of the stack (`fe-ui-patterns`) directly.
- **D-02 · The brand gate.** The decision sheet fixes the name, the corners, the blur, the hidden labels and a black-and-white scheme, but `product.variables.yaml` did not record the colours, and the generated `PRODUCT_CONFIG` files still carried the skeleton's name and green palette. The team recorded the approved brand in `product.variables.yaml` → `brand` (as the brand gate would) and regenerated every generated file from it: the three `PRODUCT_CONFIG` files, the theme block of `frontend/src/styles.css`, the generated head of `frontend/src/index.html` and `frontend/public/brand/product-values.json`.
- **D-03 · Palette.** Near-black `#141414` is the primary (main action, links, focus) and the text; greys for secondary text and borders, chosen for WCAG AA on white and on the `#f4f4f4` page (a field's border is 3:1 or more). Error red, success green and warning amber are kept as semantic exceptions to the monochrome scheme: an error must be seen as an error. The header and the footer are white with a thin border, so the black logo reads on both. On the photo overlay the filled action is white with black text.
- **D-04 · Fonts.** The owner set none: Playfair Display for headings (a hotel's classic serif) and Inter for text, both from the Factory's list, both with Cyrillic.
- **D-05 · Logo.** A square black mark with a white "Y" and the name set in a serif; the favicon is the mark alone; the default picture (`placeholder.svg`) is the mark on light grey.

## Accounts and sessions

- **D-10 · Registration signs in at once.** Registration returns a session; the person then lands on the confirmation page and enters the code from the e-mail (`accounts.confirmationCodeDigits` digits). The profile shows whether the e-mail is confirmed and offers to confirm it later (a new code can be requested). Booking does not wait for the confirmation: it would block a guest at the last step for a reason they cannot fix quickly; the hotel still reaches them by phone.
- **D-11 · Tokens.** An HMAC-signed access token lives 15 minutes and names its session; a random refresh token (stored hashed) lives 7 days and is rotated on every refresh. Every protected request checks the session and the account's status, so blocking or archiving an account ends its sessions at the next request (401).
- **D-12 · Staff invitations.** An admin adds a receptionist or an admin by e-mail; the account is `INVITED` and the e-mail carries a code. The invited person opens «Запрошення» (`/invitation`), enters the e-mail, the code, their name and a password, and is signed in as `ACTIVE`. A code can be sent again by the admin re-adding nobody: the invitation page asks for a new code (`POST /auth/invitation/resend`).
- **D-13 · First admin.** `npm run setup` creates the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` of the environment when no admin exists (the password must meet the password rule). With `SEED_DEMO_DATA=1` it also adds demo hotels, rooms and a receptionist so a fresh installation has something to show.
- **D-14 · Password reset.** A forgotten password is reset with a code (DEF-ACC-08); the answer never says whether the e-mail has an account.
- **D-15 · Codes** are valid for 30 minutes, single use; a new code replaces the previous one.

## Bookings

- **D-20 · Time-driven states are derived.** A stored `CONFIRMED` booking reads as `IN_PROGRESS` from its check-in date and `COMPLETED` from its check-out date, in the hotel's time zone; nothing is written on read. A `REQUESTED` or `NEEDS_CALL` booking whose stay has passed keeps its state (the hotel never confirmed it).
- **D-21 · The price is fixed at booking time.** The booking stores the room's price per night when it is made or changed, so a later price change does not change the guest's total or the reports.
- **D-22 · Phone at booking.** A customer without a phone gives one in the booking dialog; it is saved to their profile (decision sheet).
- **D-23 · Deleted hotels and rooms** are hidden (soft-deleted) so that bookings already over keep their names in My bookings, the front desk and the reports.
- **D-24 · A customer's change** may move a booking to another city, hotel and room; the room choices of the change form are computed with the booking's own period counted as free.


## Front desk

- **D-25 · The desk's period filter** allows past days and starts empty (every booking of the receptionist's hotels, nearest check-in first); a chosen period shows the bookings whose stay overlaps it. Its calendar is the same range field as the guests', without the longest-stay cap.
- **D-26 · The guest's phone on a desk card** is shown for a customer too (from their profile), not only for a visitor: «Ask to call» is useless without it.
- **D-27 · A rejection's reason** is required, not blank, and at most `fields.longTextMaxLength` characters; the guest reads it in the notification and in My bookings.
- **D-28 · Decisions ask first.** Confirm, Ask to call, Change and Cancel open a confirmation (Cancel in the danger look); Reject's own dialog, where the reason is typed, is its confirmation. A booking a receptionist makes is confirmed at once.
- **D-29 · A new notification reloads the desk's list**: the bell's unread count is polled (`notifications` config) and the open list reads again when it grows, so a receptionist sees a new request without reloading the page.

## Notifications

- **D-30 · Outbox worker** runs inside the API process every second; an event is retried up to 5 times, then left with its error for a person to look at. A booking change never waits for it.
- **D-31 · E-mail stub** writes each e-mail to the log and keeps the latest ones in memory for the test-support route `/test/mails`.

## Reports

- **D-40 · What a location report counts.** «Бронювань» counts bookings created in the period (any state); nights and revenue count the nights of `CONFIRMED`, `IN_PROGRESS` and `COMPLETED` bookings that fall inside the period, each night at its booking's price (decision sheet: by the stay). The mean rating is of reviews left in the period. A staff report counts each receptionist's confirmations, rejections, requests to call and bookings created for guests, by the time of the action in the hotel's zone.
- **D-42 · A report's period** counts both its days and ends today at the latest; the page opens on the four weeks ending today. The period's calendar has no longest-stay cap. The report table pages like the staff table (`domain.pages.staff`), searchable and sortable, and its CSV is what the table shows.
- **D-43 · Staff actions apply to every selected account or to none.** Block, Unblock and Archive are enabled only when each selected account is in a state the action starts from, and the confirmation names the e-mails; a set the server refuses (the admin's own account, the last active admin) changes nothing and is explained.
- **D-41 · CSV is built in the browser** from the report the API returns; PDF and Excel come later from the server (`docs/todo.md`).

## Files

- **D-50 · Photos** are uploaded one by one to `POST /uploads` (raw image body, the type checked by its bytes, EXIF removed) and a save names them by key; the record and the order of its photos are written in one transaction. The files live on the local disk behind the `FileStorage` interface; the database keeps keys, the API answers URLs under `/files/`.
- **D-51 · Admin forms show their labels.** The decision sheet hides field labels (the placeholder names a field); the admin's hotel and room forms have many choices whose chosen value alone says nothing («4», «Europe/Kyiv»), so their labels stay visible. Every customer and desk form keeps the hidden labels.
- **D-52 · A photo shows once it is sent.** A chosen file joins the list at once with «Завантажується…», is compressed in the browser and staged by `POST /uploads`; the form then shows it from the server. A refused file keeps its error and an icon until it is removed. Moves and removals wait for the form's one Save.
- **D-53 · A new hotel starts in the admin's own time zone** (the browser's) and at the product's check-in time; its stars start at three. A receptionist serves one hotel (`domain.staff.hotelsPerReceptionist`), so choosing one already serving another hotel moves them; the choice says which hotel they serve now.
- **D-54 · Hotels and rooms appear in one admin page each.** The list «Готелі й номери» links each hotel's page; a hotel's page holds its form and, once saved, its rooms (each edited in a dialog). Leaving a page with unsaved changes asks first.

