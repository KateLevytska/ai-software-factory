# Product Specification

Values are named by their variable's path (`product.variables.yaml`, `PRODUCT_CONFIG`; DEF-VAR-02). Rules (`BKG-*`) are the domain package's and are not restated here. Technical defaults (`DEF-*`) are the Factory's.

## Goals

- Guests find a free room for their dates in a hotel of the chain and book it online.
- One room never has two active bookings for one night, also for concurrent requests.
- The front desk of a hotel answers, changes and creates the bookings of that hotel in one place.
- Customers and receptionists learn of changes to their bookings in the app and by e-mail.
- Admins manage hotels, rooms and staff and see the results of the chain in reports.

## Roles

| Role | Who | Signs in on | Area after sign-in |
| --- | --- | --- | --- |
| GUEST | A visitor without an account | — | `/`, `/hotels`, `/hotels/:id` |
| CUSTOMER | A person with an account who books stays | `/login` | `/profile` |
| RECEPTIONIST | Works at a hotel (`domain.staff.hotelsPerReceptionist`) | `/login` | `/reception` |
| ADMIN | Manages hotels, rooms, staff and reports | `/login` | `/admin/hotels` |

## Owner's decisions

| Decision | Where |
| --- | --- |
| FEAT-05 … FEAT-12 are kept, unchanged | UC-1, UC-3, UC-9 … UC-22 |
| An admin has no bookings area; bookings are handled by the receptionists and the customers | UC-5, Out of scope |
| A customer without a phone in the account is asked for it when they book | UC-7 |
| The nights and the revenue of the hotels report belong to the period by the stay | UC-22 |
| A customer is notified of a booking a receptionist made for them | UC-13, UC-18 |
| The bell reads the unread count every 15 seconds and pauses in a hidden tab | UC-13 |
| The browser makes and sends each width of a photo | UC-19 |

## Use cases

### UC-1 Open the home page

Actor: GUEST. Rules: BKG-HOME-001, BKG-INV-004.

- `/` shows a banner with two actions, one to the search of hotels and one to the hotels list, and at most `domain.pages.popularHotels` popular hotels
- The hotels are ordered by the bookings made in the last 30 days without the cancelled and rejected ones, then by name, then by id; the count itself is not shown
- A card shows the hotel's photo, name, city, stars and the number of rooms free tonight in the hotel's time zone, and opens `/hotels/:id`
- A request for popular hotels with a limit outside 1–12 is answered 422 with the field `limit`
- Every screen except sign-in and registration has the header with the menu of the role and the footer (DEF-UI-03); all texts are in the language of `identity.locale`
- At 375 px and 1280 px wide no screen scrolls horizontally

### UC-2 Search the list of hotels

Actor: GUEST. Rules: BKG-RES-002, BKG-INV-001, BKG-INV-002, BKG-INV-003, BKG-INV-004.

- `/hotels` lists hotels without sign-in, `domain.pages.hotels` a page, with the total number found and numbered pages
- A visitor searches by a destination (a city or a hotel chosen from the list of destinations), dates and guests from `domain.stay.guestsMin` to `domain.stay.guestsMax`; each is optional
- With dates and guests only hotels with a room that holds the guests and is free for the stay are listed, with the lowest price per night of those rooms as the price from; a hotel without rooms is never listed
- The list is filtered by a price per night from–to and by amenities (a hotel has all the chosen ones); there is no stars filter
- The list is sorted by popularity (at first) or by price up or down, then by name, then by id
- A card shows the photo, name, city, country, stars, at most two amenities, the price from in the product's currency and, when there is one, the score with the number of reviews
- The search, filters, sort and page are in the URL; a card opens `/hotels/:id` with the same dates and guests
- A stay that is not inside the booking window is not searched: the form shows the reason at the dates, and the API answers 422 naming the field
- An unknown parameter, a page size outside 1–50 or a sort outside the list is answered 422 naming it
- An empty result says that no hotel was found and suggests changing the conditions; the reset clears every condition of the search

### UC-3 See a hotel and its free rooms

Actor: GUEST. Rules: BKG-RES-001, BKG-INV-001, BKG-INV-002, BKG-INV-003, BKG-INV-004, BKG-REV-001.

- `/hotels/:id` shows without sign-in the name, stars, city, country, photos, description, amenities in words, the map with a link that opens the hotel's Google Maps link in a new tab, and the score with one decimal when there is one
- An unknown hotel id is answered 404 and the page says the hotel was not found
- A visitor searches the hotel's rooms by dates, guests, number of rooms (`domain.stay.roomsBuckets`) and a category out of those of the hotel's rooms; the fields are filled from the search of the hotels list
- Only rooms whose capacity holds the guests and that have no active booking overlapping the stay are offered, cheapest first, then by name, then by id; a room whose booking ends on the check-in date is offered
- A room's card shows its photo, name, category, number of rooms, capacity, area, features, price per night and price of the stay (nights × price per night) in the product's currency
- The card opens a dialog with all the photos and facts of the room and the booking action
- A visitor without a session who books sees a dialog with sign-in, registration and home, and after signing in or registering returns to the same hotel, dates and guests
- An empty result says that no room is free and suggests changing the dates
- A record without a photo shows the default picture (DEF-UI-11)

### UC-4 Register as a customer

Actor: GUEST. Rules: BKG-AUTH-002, BKG-AUTH-003.

- `/register` asks for a first name, a last name (DEF-ACC-06), an e-mail, a password with its live requirements and strength, and its confirmation; it does not ask for a role
- An e-mail that does not match `accounts.email.pattern` shows an error at the field and no request is sent; sent to the API directly it is answered 422 with the field `email`
- A password outside `accounts.password.minLength`–`accounts.password.maxLength` or without a lowercase letter, an uppercase letter, a digit or one of `accounts.password.specialCharacters` shows the missing requirements and no request is sent; sent to the API directly it is answered 422 with the field `password`
- A confirmation that differs from the password shows an error at its field and no request is sent
- An e-mail that already has an account is answered 409 and the form says so at the e-mail
- After registration a code of `accounts.confirmationCodeDigits` digits is sent to the e-mail; the right code confirms it, signs the customer in and leads to the return path or to `/profile`; a new code can be requested, and the earlier code is then rejected
- A wrong code, or one entered more than 15 minutes after it was sent, is answered 422 with the field `code`
- Signing in before the e-mail is confirmed is answered 403 and the client opens the code step
- A signed-in user who opens `/register` is led to their area

### UC-5 Sign in and sign out

Actor: GUEST. Rules: BKG-AUTH-001, BKG-AUTH-002, BKG-AUTH-003.

- Every role signs in on `/login` with an e-mail and a password; the client sends no role and no portal, and the API returns the account's role with the session
- After sign-in a customer lands on `/profile`, a receptionist on `/reception`, an admin on `/admin/hotels`, or on the return path when the role may open it
- An e-mail or a password outside its format (DEF-ACC-01, DEF-ACC-02) shows an error at the field and no request is sent; a malformed e-mail sent to the API directly is answered 422 with the field `email`
- Wrong credentials are answered 401 with one message that does not say which of the two was wrong and names the attempts left
- `security.lockout.failedSignIns` failed sign-ins from one IP address lock sign-in from it for `security.lockout.minutes` minutes: 429, and the client shows the message
- The session is refreshed `security.tokenRefreshBeforeExpirySeconds` seconds before it expires; when the refresh fails the user is signed out and led to `/login` with the return path
- Without a session a protected page leads to `/login` with the return path; a signed-in user who opens `/login` is led to their area; a page of another role leads to the user's own area
- A protected API operation without a session is answered 401, and with a role that may not use it 403, whatever the client shows
- An admin has no bookings area: the admin's menu has no bookings, and an admin's request to read, answer, create, change or cancel a booking is answered 403
- Signing out ends the session: the next protected request with it is answered 401, and the client shows `/`
- One admin account exists after installation; its password meets DEF-ACC-02

### UC-6 Reset a forgotten password

Actor: GUEST. Rules: BKG-AUTH-002, BKG-AUTH-003.

- From `/login` a user asks for a reset by e-mail; the answer is the same whether an account with it exists or not
- For an existing account a code of `accounts.confirmationCodeDigits` digits is sent; with the right code the user sets a new password (DEF-ACC-02) with its confirmation and then signs in with it
- A wrong or expired code is answered 422 with the field `code`; the former password no longer signs in after the reset, and earlier sessions are answered 401
- A blocked or archived account cannot sign in after a reset

### UC-7 Book a stay

Actor: CUSTOMER. Rules: BKG-INV-001, BKG-INV-002, BKG-INV-003, BKG-INV-004, BKG-LC-001, BKG-AUTH-001, BKG-RES-001.

- A customer books an offered room for a stay: 201, the booking is `REQUESTED`, belongs to the customer and is shown in their bookings
- The booking keeps the number of nights × the price per night at the time it is made as its price, in the product's currency; a later change of the room's price does not change it
- A customer without a phone in the account is asked for it when they book; the phone (DEF-ACC-10) is saved in the account, and the customer is not asked again while the account has one
- A customer's booking without a phone in the account or in the request is answered 422 with the field `phone` and no booking is made
- An overlapping stay of the room is answered 409 (BKG-INV-001), the client says that the room was taken and searches again; of two concurrent requests for one free stay exactly one is accepted
- A stay that starts on the check-out date of another booking of the room is accepted
- Guests of 0 or more than the room's capacity are answered 422, and the message names the capacity
- A check-in before today or more than `domain.stay.windowDays` days ahead in the hotel's time zone, a check-out not after the check-in, or more than `domain.stay.maxNights` nights is answered 422 naming the field
- Booking without a session is answered 401; a receptionist or an admin on the customer's operation is answered 403

### UC-8 See my bookings

Actor: CUSTOMER. Rules: BKG-AUTH-001, BKG-LC-001, BKG-LC-002, BKG-INV-004, BKG-REV-001.

- `/profile` shows the customer's own bookings in three tabs: upcoming (`REQUESTED`, `NEEDS_CALL`, `CONFIRMED` and `IN_PROGRESS` before their check-out date), past (`COMPLETED`, and those never answered once their check-out date has come) and cancelled (`CANCELLED`, `REJECTED`)
- A card shows the photo, hotel, place, dates, guests, nights, state in words and price, and opens the details with the room, the time the booking was made and, for a `REJECTED` booking, the reason
- Dates and "today" are those of the hotel's time zone
- A `CONFIRMED` booking is `IN_PROGRESS` from the hotel's check-in time on the check-in date and `COMPLETED` from the start of the check-out date in the hotel's time zone; reading a list changes no stored state
- A booking that nobody answered keeps its state until a receptionist or the customer acts; nothing confirms or rejects it on its own
- The change and cancel actions are shown only for a `REQUESTED`, `CONFIRMED` or `NEEDS_CALL` booking at least `domain.stay.changeWindowHours` hours before check-in
- Another customer's booking is answered 404; a tab without bookings says so

### UC-9 Change my booking

Actor: CUSTOMER. Rules: BKG-LC-001, BKG-LC-002, BKG-INV-001, BKG-INV-002, BKG-INV-003, BKG-INV-004, BKG-AUTH-001.

- The form opens filled with the booking's values and its fields open in turn: city, guests and dates, hotel, room; each offers only what is available for the fields before it, and a changed earlier field clears the later ones
- The change asks first (DEF-UI-14); an accepted change saves the new values and the new price and puts the booking into `REQUESTED`
- A change is checked as a new booking with its own stay left out: a room taken by another booking is answered 409 (BKG-INV-001), a stay outside the booking window or too many guests 422
- Less than `domain.stay.changeWindowHours` hours before check-in, or in a state other than `REQUESTED`, `CONFIRMED` or `NEEDS_CALL`, the change is answered 409 naming BKG-LC-002
- After the change the former stay is available to others
- Another customer's booking is answered 404 and is not changed

### UC-10 Cancel my booking

Actor: CUSTOMER. Rules: BKG-LC-001, BKG-LC-002, BKG-AUTH-001, BKG-INV-001.

- The cancellation asks first (DEF-UI-14); closing the question changes nothing
- A cancelled booking is `CANCELLED`, stays in the cancelled tab, and its stay is available again
- Less than `domain.stay.changeWindowHours` hours before check-in, or in a state other than `REQUESTED`, `CONFIRMED` or `NEEDS_CALL`, the cancellation is answered 409 naming BKG-LC-002
- Another customer's booking is answered 404 and is not changed

### UC-11 Review a stay

Actor: CUSTOMER. Rules: BKG-REV-001, BKG-AUTH-001, BKG-LC-001.

- The review action is shown only on the customer's `COMPLETED` booking without a review; once sent, a message thanks the customer and "review left" replaces the action
- A review has stars from `fields.ratingMin` to `fields.ratingMax` and a comment of at most `domain.reviews.commentMaxLength` characters; both are optional, and a review with neither is answered 422
- Stars outside the scale or a longer comment are answered 422 naming the field
- A review of a booking in another state and a second review are answered 409 naming BKG-REV-001; of two concurrent first reviews exactly one is accepted
- A review of another customer's booking is answered 404
- The review is published at once; no operation changes or deletes it
- The hotel's score is the mean of the stars of its reviews with one decimal; reviews without stars do not count, and with none the score is not shown

### UC-12 Manage my profile

Actor: CUSTOMER. Rules: BKG-AUTH-001, BKG-AUTH-002, BKG-AUTH-003.

- `/profile` shows every signed-in user, a receptionist and an admin included, their own photo or initials, first and last name with the role, e-mail and whether it is confirmed, and phone; only a customer sees bookings there
- First name, last name (DEF-ACC-06) and phone (DEF-ACC-10) are saved together; a field outside its format shows an error at the field, and the API answers 422 naming it
- A photo of `photos.formats` up to `photos.maxUploadBytes` replaces the previous one; another type by its content is answered 422 with the field `photo`
- A change of e-mail sends a code to the new one; the e-mail changes only after the right code, and one that already has an account is answered 409
- A change of password needs the current one, a new one (DEF-ACC-02) and its confirmation; a wrong current one is answered 422 at its field
- A user reads and changes only their own profile; without a session the operation is answered 401

### UC-13 Receive notifications as a customer

Actor: CUSTOMER. Rules: BKG-EVT-001, BKG-NTF-001, BKG-AUTH-001.

- A receptionist's confirmation, request to call, rejection (with its reason), change or cancellation of the customer's booking gives the customer one notification in the app and one e-mail
- A booking that a receptionist made for the customer gives the customer one notification in the app and one e-mail
- The customer gets no notification of their own actions
- The bell reads the unread count every 15 seconds and sends no such request while its tab is hidden
- The bell shows the unread count; the list shows the newest first, `domain.pages.notifications` a page, each with its type in words, the hotel, the dates and its time
- Opening a notification opens its booking and marks it read; reading all sets the unread count to 0
- Another user's notification is answered 404
- When the delivery fails the change of the booking stays saved and the delivery is retried; a retry gives no second notification; a change that is not saved gives none
- Until a mail service is connected the e-mail is written to the log of the stub mailer

### UC-14 Receive notifications as a receptionist

Actor: RECEPTIONIST. Rules: BKG-EVT-001, BKG-NTF-001, BKG-AUTH-001, BKG-DESK-001.

- A new, changed or cancelled booking by a customer gives every receptionist assigned to its hotel at that time one notification and one e-mail, and a receptionist of another hotel none
- Opening the notification shows its booking on `/reception`; it is never answered 404 to a recipient
- A new notification about a booking refreshes the list of `/reception` without reloading the page
- The bell, the list, reading one and reading all work as in UC-13
- An admin has no bell, and the admin's client sends no request about notifications

### UC-15 See the bookings of the hotel

Actor: RECEPTIONIST. Rules: BKG-DESK-001, BKG-AUTH-001, BKG-INV-004.

- `/reception` lists the bookings of the receptionist's hotel (as `domain.staff.hotelsPerReceptionist` says), nearest check-in first, `domain.pages.desk` a page, with their number
- The period at first is `domain.desk.defaultPeriod`; without a period every booking is listed, with one those whose stay overlaps it
- The list is filtered by period, room, states and the guest's name or phone; the hotel filter and the hotel on a card are shown only to a receptionist who serves more than one hotel
- A card shows the state, dates, nights, room, guests and whom the booking is for: a customer or a visitor with first and last name, and the phone on a line of its own when there is one
- A booking of another hotel is answered 404; a customer or an admin who requests the list is answered 403
- An empty list says that no booking was found

### UC-16 Answer a booking

Actor: RECEPTIONIST. Rules: BKG-DESK-001, BKG-LC-001, BKG-AUTH-001, BKG-EVT-001.

- A `REQUESTED` booking offers confirm, ask to call and reject; a `NEEDS_CALL` booking offers confirm and reject
- Confirm puts the booking into `CONFIRMED`, ask to call into `NEEDS_CALL`, reject with a reason into `REJECTED`; the reason is at most `fields.longTextMaxLength` characters
- Each of the three asks first (DEF-UI-14)
- A rejection without a reason is answered 422 with the field `reason`
- A rejected booking releases its stay, and the customer sees the reason
- Asking to call or rejecting a `CONFIRMED` booking, and any answer to a `REJECTED`, `CANCELLED` or `COMPLETED` one, is answered 409 naming BKG-LC-001
- Answering a booking of another hotel is answered 404 and changes nothing

### UC-17 Change or cancel a booking at the front desk

Actor: RECEPTIONIST. Rules: BKG-DESK-001, BKG-LC-001, BKG-LC-002, BKG-INV-001, BKG-INV-002, BKG-INV-003, BKG-INV-004, BKG-AUTH-001.

- A `CONFIRMED` or `NEEDS_CALL` booking at least `domain.stay.changeWindowHours` hours before check-in offers change and cancel; each asks first (DEF-UI-14)
- The form of UC-9 opens filled with the booking's values and the hotel fixed; the saved change keeps the booking's state
- A change is checked as in UC-9: 409 for a taken room, 422 for a stay outside the booking window or too many guests
- A change to a room of another hotel is answered 403
- A cancelled booking is `CANCELLED` and its stay is available again
- Less than `domain.stay.changeWindowHours` hours before check-in a change or a cancellation is answered 409 naming BKG-LC-002

### UC-18 Create a booking at the front desk

Actor: RECEPTIONIST. Rules: BKG-DESK-001, BKG-LC-001, BKG-AUTH-001, BKG-AUTH-002, BKG-INV-001, BKG-INV-002, BKG-INV-003, BKG-INV-004, BKG-NTF-001.

- A receptionist creates a booking at their hotel for a customer found by e-mail or for a visitor with first name, last name (DEF-ACC-06) and phone (DEF-ACC-10); it starts `CONFIRMED`
- A customer's booking is one booking owned by the customer and created by the receptionist, and is shown in the customer's bookings
- The customer is notified of the booking as UC-13 says
- A visitor's booking has no owner and notifies nobody
- A request with both a customer and a visitor, or with neither, is answered 422; an e-mail without a customer's account is answered 422 with the field `email`
- The stay, the guests and the room are checked as in UC-7; the customer's phone is not required here
- A booking at another hotel is answered 403

### UC-19 Manage hotels

Actor: ADMIN. Rules: BKG-RES-003, BKG-RES-001, BKG-INV-004, BKG-STAFF-001, BKG-AUTH-001.

- `/admin/hotels` lists the hotels; an admin adds, changes and deletes them, and there is no archive of hotels
- The form has the name, city, country, stars (1–5), description, amenities from their list, time zone from a searchable list with none chosen at first, check-in time (`domain.stay.checkInTime` at first), Google Maps link, receptionists out of the active ones, and photos
- A time zone or an amenity outside its list is answered 422 at the field; a link from which no coordinates are read is answered 422 at `mapLink`
- A saved Google Maps link, a short one included, gives the map and the link on the hotel's page
- A hotel may have no receptionist; a receptionist chosen beyond what `domain.staff.hotelsPerReceptionist` allows is answered 422 at the field
- Photos are chosen together, reordered and removed in the form, and the first is the cover; a photo larger than `photos.maxUploadBytes` after compression shows its own error and the others are added (DEF-IMG-01)
- The browser makes and sends each width of `photos.srcsetWidths` of a photo
- One save at the end of the form writes the fields and the photos together or nothing; a form that changes a hotel opens with its values; leaving with unsaved changes asks first
- A deletion asks first; a hotel with a `REQUESTED`, `NEEDS_CALL`, `CONFIRMED` or `IN_PROGRESS` booking is not deleted: 409 naming BKG-RES-003
- A deleted hotel is in no list, search or form; the bookings already over keep its name in the customer's bookings, the front desk and the reports
- A guest's request is answered 401, a customer's or a receptionist's 403

### UC-20 Manage the rooms of a hotel

Actor: ADMIN. Rules: BKG-RES-003, BKG-RES-001, BKG-INV-002, BKG-AUTH-001.

- An admin lists, adds, changes and deletes the rooms of a hotel, and there is no archive of rooms
- The form has the name, category (single, double, suite), number of rooms, capacity (required, at least 1), area in m², features out of `domain.roomFeatures`, description of at most `domain.resources.unitDescriptionMaxLength` characters, price per night in the product's currency (more than 0) and photos
- A field missing, outside its limit or outside its list is answered 422 naming it
- The photos, the one save, the filled form and the question before leaving work as in UC-19
- A saved room is offered in the search of its hotel's free rooms
- A deletion asks first; a room with a `REQUESTED`, `NEEDS_CALL`, `CONFIRMED` or `IN_PROGRESS` booking is not deleted: 409 naming BKG-RES-003
- A deleted room is in no list, search or form; the bookings already over keep its name
- A guest's request is answered 401, a customer's or a receptionist's 403

### UC-21 Manage the staff

Actor: ADMIN. Rules: BKG-STAFF-001, BKG-AUTH-001, BKG-AUTH-002, BKG-AUTH-003.

- `/admin/staff` lists the staff and, in its own tab, the archive, `domain.pages.staff` a page, with name, e-mail, role, hotel, date added, status and last sign-in; it is searched, sorted and filtered by status
- An admin adds a receptionist with a hotel, or an admin, by e-mail: the account is `INVITED` and a code of `accounts.confirmationCodeDigits` digits is sent to the e-mail
- With the code the invited person sets first name, last name and a password (DEF-ACC-02) and the account is `ACTIVE`; before that it cannot sign in
- A receptionist without a hotel is answered 422; more hotels than `domain.staff.hotelsPerReceptionist` allows are answered 422; an e-mail that already has an account is answered 409, also for concurrent requests
- An admin blocks, unblocks and archives one or many selected accounts; each action asks first (DEF-UI-14)
- A blocked or archived account cannot sign in, and its next request is answered 401; an unblocked one can sign in again
- An archived account never comes back: unblocking it is answered 409
- Blocking or archiving oneself or the last active admin is answered 409 naming BKG-STAFF-001
- A customer or a receptionist who requests the staff is answered 403

### UC-22 Build reports

Actor: ADMIN. Rules: BKG-RPT-001, BKG-REV-001, BKG-LC-001, BKG-INV-004, BKG-AUTH-001.

- `/admin/reports` builds a report by type (staff, hotels), hotel (all or one) and period
- The staff report shows per receptionist how many bookings they confirmed, rejected, asked to call and created in the period; a booking cancelled after its confirmation counts as confirmed
- The hotels report shows per hotel the bookings created in the period, the nights and the revenue of its `CONFIRMED`, `IN_PROGRESS` and `COMPLETED` bookings in the product's currency, and the mean of the stars of the reviews left in the period
- The nights and the revenue of the hotels report are those of the stay: the nights that fall inside the period and their share of the booking's price, whenever the booking was made
- The period is counted in each hotel's time zone; one that ends after today, or before it starts, is answered 422
- The report is a table and is saved as a CSV file with the same rows
- With no booking and no action in the period the page says that there is no data instead of the table, and the save as CSV is disabled
- A customer or a receptionist who requests a report is answered 403

## Out of scope

- Payments
- Channel managers
- Loyalty programmes
- A bookings area for admins (the owner's decision)
- Reports as PDF and Excel files
- A real mail service: e-mails go to the stub mailer
- An S3 bucket for photos: they are kept on the local disk behind one storage interface
- A captcha on registration (DEF-SEC-07)
- Moderation, change and deletion of reviews
- A stars filter in the search of hotels
- An archive of hotels and rooms

## Rules that do not apply

None: every rule of the domain package is relied on by a use case.
