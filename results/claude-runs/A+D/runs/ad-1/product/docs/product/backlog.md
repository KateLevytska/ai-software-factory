# Backlog of the first release

The tasks the first release of `docs/owner/brief.md` was built in, with their acceptance criteria (AC). Every automated test names the task and the AC it proves at the start of its title (`'B-06 AC-2: …'`), and the domain rules of `.factory/domains/booking/invariants.md` it asserts as tags at the end (`@BKG-INV-001`). Backend tests live in `backend/test`, frontend tests next to their files in `frontend/src`, black-box tests in `qa/api` (the API) and `qa/e2e` (the browser). Values (limits, page sizes, windows) are named by their path in `PRODUCT_CONFIG` and never repeated here.

## Backend (`backend/`, contract `contracts/openapi.yaml`)

### B-01 · Accounts and sessions (DEF-ACC, DEF-SEC, BKG-AUTH-002/003)
- AC-1 A customer registers with a first and last name, an e-mail and a password with its confirmation; an e-mail that has an account is refused; registration opens a session and sends a code to confirm the e-mail.
- AC-2 Every operation that takes an e-mail (registration, sign-in, reset, invitation) refuses a malformed one with 422 at `email`, before anything else.
- AC-3 A password that breaks the password rule is refused with 422 at `password`.
- AC-4 Every role signs in at one operation (`POST /auth/login`) with the e-mail and the password only; the role comes from the account and is answered with the session; a role sent by the client changes nothing.
- AC-5 A wrong password answers 401 with the attempts left; the last allowed failure locks the address for a while (429), also under parallel attempts.
- AC-6 A refresh token gives a new session once (rotation); signing out ends the session.
- AC-7 A forgotten password is reset with a code from the e-mail; the answer never says whether the e-mail has an account.
- AC-8 An invited staff account cannot sign in before it sets its password.

### B-02 · Profile (DEF-ACC-05/09/12)
- AC-1 The name and the phone change in one save; a phone of the wrong format is refused.
- AC-2 A photo is checked by its bytes and replaces the previous one.
- AC-3 A new password needs the current one.
- AC-4 The e-mail is confirmed with its code; a new e-mail changes only after the code sent to it; a code that does not match is refused at its field.

### B-03 · Hotels list (BKG-RES-002)
- AC-1 Only hotels that can be booked are listed, each with its price from (its cheapest room).
- AC-2 With a stay and guests, only hotels with a free room for the party are listed.
- AC-3 Amenities and a price range filter the list.
- AC-4 The list is sorted by popularity or by price.
- AC-5 Pages of the asked size come with the total.
- AC-7 The destinations are the cities, then the hotels that have rooms.

### B-04 · Popular hotels (BKG-HOME-001)
- AC-1 Hotels are ranked by their bookings of the last 30 days; cancelled ones do not count.
- AC-2 The rooms free tonight leave out a room booked tonight, not one checking out today.
- AC-3 A limit outside the allowed range is refused.

### B-05 · A hotel's page and its offers (BKG-RES-001, BKG-INV-003/004)
- AC-1 A hotel's details with its score; an unknown hotel is 404.
- AC-2 The free rooms that hold the party, each with its price per night and for the stay.
- AC-3 The category and the number of rooms narrow the offers.
- AC-4 An invalid stay is refused with its field and rule.

### B-06 · Bookings (BKG-INV-001/002/003, BKG-LC-001/002)
- AC-1 A booking of a free room waits for the hotel (`REQUESTED`) and is in My bookings.
- AC-2 An overlapping active booking is refused (409, BKG-INV-001), a touching one is taken; of parallel bookings of the same nights exactly one is taken.
- AC-3 A party above the room's capacity is refused.
- AC-4 A stay outside the booking window or longer than the longest stay is refused.
- AC-5 A customer without a phone gives one when booking; it is kept in the profile.
- AC-6 A customer changes the city, guests, dates, hotel or room; the change waits for the hotel again.
- AC-7 Another customer's booking is 404.
- AC-8 A cancelled booking keeps its record and frees its nights.
- AC-9 Change and cancel close `domain.stay.changeWindowHours` hours before check-in in the hotel's zone.
- AC-10 A completed stay reads as past; reading changes nothing.

### B-07 · Reviews (BKG-REV-001)
- AC-1 A stay is reviewed only once it is completed, by its owner.
- AC-2 A second review, also at the same moment, is refused.
- AC-3 Stars and comment are both optional, the stars on the rating scale.
- AC-4 The hotel's score is the mean of the stars; reviews without stars do not count.

### B-08 · Front desk (BKG-DESK-001)
- AC-1 A receptionist sees every booking of their hotel only, nearest check-in first, filtered by a period, a room, states and a guest.
- AC-2 Confirm, ask to call and reject with a reason follow the lifecycle; a rejection needs its reason.
- AC-3 The desk changes (hotel fixed, stays confirmed) and cancels a booking by the owner's window.
- AC-4 A booking for a visitor (name, phone) or a customer (e-mail) starts confirmed; never at another hotel.

### B-09 · Events and notifications (BKG-EVT-001, BKG-NTF-001)
- AC-1 What a customer does goes to the receptionists of the hotel, in the app and by e-mail.
- AC-2 What the desk does goes to the owner, a rejection with its reason.
- AC-3 A user reads and marks only their own notifications; the unread count follows.
- AC-4 An admin has no notifications.
- AC-5 A consumer that fails leaves the event for the next round and the booking untouched.

### B-10 · Hotels and rooms for admins (BKG-RES-003)
- AC-1 A hotel saves its fields, time zone, Google Maps link (read into coordinates), receptionists and photos in order; an unknown zone or an unreadable link is 422 at its field.
- AC-2 A receptionist serves one hotel.
- AC-3 Rooms are added, read and changed with their closed list of features and photos.
- AC-4 A hotel or a room with a booking not yet over is not deleted (409); once over it goes, its name kept on the bookings.
- AC-5 Only an admin manages hotels.

### B-11 · Staff (BKG-STAFF-001)
- AC-1 An admin invites a receptionist of a hotel or an admin by e-mail; the code sets the password; an e-mail with an account is refused.
- AC-2 A blocked account is signed out at its next request; unblocked it signs in again.
- AC-3 Archived accounts are listed apart and never come back.
- AC-4 An admin never blocks or archives themselves or the last active admin; a batch with one broken rule changes nothing.
- AC-5 Only an admin manages staff.

### B-12 · Reports (BKG-RPT-001)
- AC-1 A hotels report counts the bookings, the nights and the revenue of a period and the mean rating; a staff report counts each receptionist's confirmations, rejections, calls asked and bookings made.
- AC-2 A period with nothing in it is empty.
- AC-3 A period ending after today is refused; only admins build reports.

### B-13 · Uploads (DEF-IMG-01)
- AC-1 A photo keeps its picture and loses its EXIF.
- AC-2 A file larger than the limit is 413, a non-image 415 or 422, no session 401.

### B-14 · Test support (`ENABLE_TEST_SUPPORT=1` only)
- AC-1 The cleanup removes the hotels and users it names with their bookings.
- AC-2 The sweep removes what is marked as test data; the clock can be pinned and released.

## Frontend (`frontend/`)

### F-01 · Shell and brand
- AC-1 Every page has the header (logo, menu by role, sign-in or the user's menu) and the footer; the brand of the decision sheet.

### F-02 · Sign-in, registration and codes (DEF-ACC, owner's clarification of 2026-11-21)
- AC-1 One page `/login` for every role sends only the e-mail and the password; the answered role chooses the area.
- AC-2 A malformed e-mail shows its error and sends no request.
- AC-3 Wrong credentials show the server's words with the attempts left.
- AC-4 Registration: names, e-mail, password and its confirmation; a weak password lists what it lacks; an e-mail already registered says so; then the e-mail's confirmation.
- AC-5 The confirmation page names the address and confirms it with the code; a new code can be asked for.
- AC-6 A forgotten password: a code to the e-mail, then the new password.
- AC-7 An invited staff member sets their password with the code and is signed in.

### F-03 · Home
- AC-1 The banner and a card per popular hotel with its city, stars, photo and rooms free tonight.
- AC-2 A failed read offers to try again.

### F-04 · Notifications bell (BKG-NTF-001)
- AC-1 A customer and a receptionist get the bell with the unread count, which notices new arrivals.
- AC-2 The list says each event in words, a rejection with its reason, and opens its booking.
- AC-3 One or all are marked read.
- AC-4 An admin has no bell.

### F-05 · Hotels list (BKG-RES-002)
- AC-1 The list for the search, the filters, the sort and the page, each card with its price from and a link that keeps the stay.
- AC-2 The search: a city or a hotel, the stay and the guests.
- AC-3 The price range (explained when wrong) and the amenities filter the list.
- AC-4 Reset only while a filter is chosen.
- AC-6 The search, filters, sort and page live in the URL.

### F-06 · A hotel's page and booking (BKG-RES-001, BKG-LC-001)
- AC-1 The hotel's photos, about, amenities, score and map link, and the search of its free rooms.
- AC-2 Each room with its features and the price per night and for the stay; its details in a dialog with Book.
- AC-3 A visitor who books is asked to sign in or register and comes back to the same hotel and stay.
- AC-4 A customer books (a phone asked only when the account has none); the booking waits for the hotel; staff cannot book.
- AC-5 A room taken meanwhile says so and the offers are read again.

### F-07 · Profile and My bookings (DEF-ACC-12, BKG-LC-002, BKG-REV-001)
- AC-1 A customer sees their bookings by tab — upcoming, past, cancelled — with their states and only the actions their state allows.
- AC-2 A change opens filled with the booking and offers only what the server finds free.
- AC-3 A completed stay offers one review.
- AC-5 The photo, the name with the role, the e-mail and its confirmation, the phone, the password and the e-mail change.
- AC-6 The photo is compressed in the browser before it is sent.

### F-08 · Front desk (BKG-DESK-001)
- AC-1 Every booking of the receptionist's hotels, filtered by a period, the hotel (for several), the room, the states and a guest.
- AC-2 A card says the period and nights, the room, the guests and whom the booking is for, with the phone.
- AC-3 The actions by state, each asked first; Reject with a reason in its dialog.
- AC-4 A booking for a visitor or a customer, with the room chosen from the free ones.
- AC-5 A new notification reloads the list; a notification's booking opens in a dialog.

### F-09 · Hotels and rooms for admins (BKG-RES-003)
- AC-1 The hotels list and a hotel's form, saved by one Save.
- AC-2 The time zone from the list and the Google Maps link; a field the server refuses is explained.
- AC-3 Rooms added, changed and deleted (asked first; refused while bookings are not over).
- AC-4 Several photos at once, each with its progress or error, moved and removed in the form.
- AC-5 The receptionists assigned from the active ones.
- AC-6 Leaving with changes asks first.

### F-10 · Staff for admins (BKG-STAFF-001)
- AC-1 Staff and archive in a table with search, status filter, sort and pages.
- AC-2 An invitation: e-mail, role and, for a receptionist, the hotel.
- AC-3 Block, unblock and archive, enabled only when they apply to every selected account, asked first naming the e-mails.

### F-11 · Reports for admins (BKG-RPT-001)
- AC-1 The hotel, the report and a period up to today, then Build; the result in a table.
- AC-2 The hotels report: bookings, nights, revenue and the mean rating.
- AC-3 The staff report: each receptionist's actions.
- AC-4 An empty period says "no data" and Download is off.
- AC-5 A period past today is explained.

## QA (`qa/`)

### Q-01 · API acceptance suite
Verifies B-01 … B-12 through the public API on `API_URL` (`qa/api`), with data prepared through test support (B-14).

### Q-02 · Browser journeys
Verifies F-02 … F-11 in Chromium on `BASE_URL` (`qa/e2e`), and keeps the role sessions of the design review (`qa/sessions`).
