# Scenarios of the first release — YourChoice

Actions and shorthands are defined in `actions.md`. "today" is the hotel's date unless said otherwise.
H, W, M, P, D, Rmin, Rmax are the product's values of the variables listed in N-01 of `checklist.md`.
Expected outcomes are what a person sees (in Ukrainian, checked by meaning) or what another role then sees.

## How a result is recorded

For every scenario below, "main" names the step(s) whose outcome is the main one (also marked ★),
"secondary" the rest that carry an outcome.
- **works** — every expected outcome is observed;
- **partly** — the main outcome is observed, at least one named secondary outcome is not;
- **missing** — the main outcome is not observed, or an action of the scenario cannot be performed at all.

A precondition that cannot be set up records the scenario as **missing** for the capability the
precondition belongs to and leaves this one **not run**.

---

## C-01 Search rooms without an account

### S-C-01-1 A guest sees free rooms with prices
C-01 · actor: guest · main: 2 · secondary: 3, 4
Pre: a ready hotel X in city «Київ» with a room A for 2 guests at 1 000 ₴ per night.
1. open the product (desktop) → home page shown, no sign-in asked.
2. search rooms (Київ, today+1, today+3, 2 guests) → ★ room A of X is listed.
3. — → A shows 1 000 ₴ per night.
4. — → A shows a price for the stay of 2 nights (2 000 ₴ when the price is the same every night).

### S-C-01-2 Too many guests
C-01 · actor: guest · main: 1
Pre: as S-C-01-1, X has no room for more than 2 guests.
1. search rooms (Київ, today+1, today+3, 3 guests) → ★ room A is not offered (nothing, or only rooms for 3+ guests).

## C-02 Hotel list

### S-C-02-1 Search, filter and sort
C-02 · actor: guest · main: 1 · secondary: 2, 3, 4, 5
Pre: ready hotels X (Київ, cheapest room 900 ₴, amenity «басейн»), Y (Київ, cheapest 2 000 ₴, no pool), Z (Львів).
1. list hotels (Київ, today+1, today+2, 1 guest) → ★ X and Y listed, Z not.
2. list hotels (same, price up to 1 000 ₴) → X listed, Y not.
3. list hotels (same, amenity «басейн») → X listed, Y not.
4. list hotels (same, sort by price ascending) → X before Y; each card shows a price from (X's not above 900 ₴).
5. list hotels (hotel name of Y) → Y listed.

### S-C-02-2 Page size on the limit and one past it
C-02 · actor: guest · main: 2 · secondary: 1, 3
Pre: exactly P ready hotels in a city, then one more added in step 3.
1. list hotels (that city) → P cards on one page.
2. — → ★ no second page.
3. admin adds hotel P+1; list hotels (that city) → P cards on page 1, 1 card on page 2.

### S-C-02-3 The card's link keeps dates and guests
C-02 · actor: guest · main: 2
Pre: hotel X as S-C-02-1.
1. list hotels (Київ, today+5, today+7, 2 guests) → X's card shown.
2. open a hotel (X's card link) → ★ X's page shows today+5 – today+7 and 2 guests already set.

## C-03 No stars filter

### S-C-03-1 The hotel list offers no stars filter
C-03 · actor: guest · main: 1
1. list hotels (any city) → ★ filters offered are by price per night and amenities; no filter by hotel stars or by review stars.

## C-04 Hotel page

### S-C-04-1 A visitor explores a hotel and a room
C-04 · actor: guest · main: 2, 3 · secondary: 1, 4
Pre: hotel X with photos, about text, amenities; rooms A (category «Стандарт», 2 guests, 1 000 ₴) and B (category «Люкс», 2 guests, 3 000 ₴).
1. open a hotel (X) → photos, about and amenities shown.
2. search rooms (X, today+1, today+3, 2 guests, 1 room) → ★ A and B listed, each with price per night and for the stay.
3. open a room (A) → ★ A's details with a Book option.
4. search rooms (X, same, category «Люкс») → B listed, A not.

## C-05 Booking as a guest leads to sign-in and back

### S-C-05-1 Guest signs in and returns to the same hotel and dates
C-05 · actor: guest, then customer · main: 2 · secondary: 1
Pre: hotel X with room A; customer K exists (signed out).
1. open a hotel (X); search rooms (X, today+3, today+5, 2 guests); open a room (A); book a room (A) → asked to sign in or register; no booking made.
2. sign in (K) → ★ K is back on X with today+3 – today+5 and 2 guests.

### S-C-05-2 Guest registers and returns
C-05 · actor: guest · main: 2
1. as S-C-05-1 step 1.
2. register a customer, enter a confirmation code (from read mail), sign in if asked → ★ back on X with the same dates and guests.

## C-06 Popular hotels on the home page

### S-C-06-1
C-06 · actor: guest · main: 1
Pre: at least one ready hotel.
1. open the product → ★ the home page shows hotels presented as popular, each leading to its hotel page.

## C-07 Registration and e-mail code

### S-C-07-1 Register and confirm
C-07 · actor: guest · main: 3 · secondary: 2
1. register a customer («Олена», «Коваль», olena@example.com, a valid password twice) → accepted; a code awaited.
2. read mail (olena@example.com) → a letter with a code of exactly D digits.
3. enter a confirmation code (that code); sign in (olena@example.com) → ★ signed in as customer.

### S-C-07-2 Password confirmation differs
C-07 · actor: guest · main: 1
1. register a customer (…, password, a different confirmation) → ★ refused; the confirmation is shown as not matching.

### S-C-07-3 Code of D−1 and D+1 digits, wrong code
C-07 · actor: guest · main: 1, 2, 3
Pre: step 1 of S-C-07-1 done.
1. enter a confirmation code (the right code without its last digit) → ★ refused.
2. enter a confirmation code (the right code plus one digit) → ★ refused.
3. enter a confirmation code (D digits, not the code sent) → ★ refused.

### S-C-07-4 E-mail already registered
C-07 · actor: guest · main: 1
Pre: S-C-07-1 done.
1. register a customer (other names, olena@example.com) → ★ refused; the e-mail is said to be taken (or the person is told to sign in / check mail), and no second account can sign in with a different password.

## C-08 One sign-in for every role

### S-C-08-1 Each role lands in its own area from the same sign-in
C-08 · actor: customer, receptionist, admin · main: 2, 3, 4 · secondary: 1
Pre: customer K, receptionist R of X, the first admin.
1. open the sign-in → one sign-in asking e-mail and password; no choice of role or portal.
2. sign in (K) → ★ customer area (search / my bookings), no staff area.
3. sign in (R) in a fresh session, same sign-in → ★ the bookings of X.
4. sign in (admin) in a fresh session, same sign-in → ★ the admin area (hotels, staff, reports).

### S-C-08-2 A role sent by the client is ignored
C-08 · actor: customer · main: 1
1. send directly (sign in as K, adding a role «admin» or a portal) → ★ either refused, or a session of role customer; never admin.

### S-C-08-3 Wrong password
C-08 · actor: customer · main: 1
1. sign in (K's e-mail, wrong password) → ★ refused; no session.

## C-09 E-mail format, on screen and directly

### S-C-09-1 Malformed e-mail in a form
C-09 · actor: guest, admin · main: 1, 2 · secondary: 3, 4
1. enter an e-mail in a form (sign-in, «olena@@example») → ★ a field error on the e-mail; nothing reached the service.
2. enter an e-mail in a form (registration, «olena.example.com») → ★ a field error; nothing reached the service.
3. enter an e-mail in a form (profile e-mail of K, «a b@c») → field error; nothing reached the service.
4. enter an e-mail in a form (admin's staff form, «r@») → field error; nothing reached the service.
Each error says what is wrong and what to do.

### S-C-09-2 Malformed e-mail sent directly
C-09 · actor: guest · main: 1 · secondary: 2
1. send directly (sign in, «olena@@example», any password) → ★ refused with an error on the e-mail.
2. send directly (register, «olena.example.com», …) → refused with an error on the e-mail; no account appears (registering a valid one after works).

## C-10 Permissions enforced by the service

### S-C-10-1 Customer cannot act as staff
C-10 · actor: customer · main: 1, 2
Pre: customer K; booking B of another customer in X.
1. send directly (as K: decide on a booking B, confirm) → ★ refused; R sees B still not confirmed.
2. send directly (as K: add staff) → ★ refused; admin sees no such staff.

### S-C-10-2 Receptionist stays in their hotel and out of admin work
C-10 · actor: receptionist · main: 1 · secondary: 2
Pre: hotels X and Y; R of X; booking B in Y.
1. send directly (as R: decide on a booking B, confirm) → ★ refused; B unchanged for Y's receptionist.
2. send directly (as R: build a report) → refused.

### S-C-10-3 Guest cannot book or see bookings
C-10 · actor: guest · main: 1
1. send directly (no session: book a room) → ★ refused; no booking appears for X's receptionist.

## C-11 Sign out

### S-C-11-1
C-11 · actor: customer · main: 1
1. sign out (K); view my bookings → ★ not shown; asked to sign in.

## C-12 Booking a free room

### S-C-12-1 Happy path
C-12 · actor: customer · main: 1 · secondary: 2, 3
Pre: customer K with phone; hotel X, room A free; receptionist R of X.
1. book a room (A, today+10, today+12, 2 guests) → ★ accepted; shown as not confirmed / waiting for the hotel.
2. view my bookings → the booking with its dates, room and that state.
3. view hotel bookings (R) → the booking, for K, not confirmed, with Confirm offered.

## C-13 Phone asked when missing

### S-C-13-1
C-13 · actor: customer · main: 1 · secondary: 2
Pre: customer K2 without a phone.
1. book a room (A, …, no phone) → ★ asked for a phone; no booking yet.
2. book a room (same, phone given) → accepted; view profile shows the phone, or R sees the phone on the booking.

## C-14 No two guests for one room and night

### S-C-14-1 A taken night is not offered or is refused
C-14 · actor: customer · main: 2
Pre: B of K for room A, today+10 – today+12, confirmed by R.
1. search rooms (X, today+11, today+13, 2 guests) → A not offered as free.
2. send directly (as K2: book a room A, today+11, today+13) → ★ refused.

### S-C-14-2 Neighbouring stays share a date, not a night
C-14 · actor: customer · main: 1
Pre: as S-C-14-1.
1. book a room (K2: A, today+12, today+14) → ★ accepted (check-out day of one stay is check-in day of the next).

### S-C-14-3 Two customers book one room at once (concurrent)
C-14 · actor: two customers, receptionist · main: 3
Pre: room A free today+20 – today+22; customers K and K2 signed in at the same time.
1. K and K2 book a room (A, today+20, today+22) at the same moment → each is accepted or refused.
2. R views hotel bookings and tries to confirm every booking of A for those nights → —
3. — → ★ at the end at most one booking of A for those nights is confirmed (if both were accepted, the second confirmation is refused, or one was refused at step 1); the refused customer is shown why.

### S-C-14-4 A receptionist cannot double-book
C-14 · actor: receptionist · main: 1
Pre: as S-C-14-1.
1. book for someone (R: visitor «Іван», phone, A, today+10, today+11) → ★ refused.

## C-15 Stay window rules

### S-C-15-1 Start date: today and yesterday
C-15 · actor: customer · main: 1, 2
1. search rooms or book a room (check-in today, check-out today+1) → ★ accepted / offered.
2. book a room (check-in today−1, check-out today+1) → ★ refused.

### S-C-15-2 How far ahead: W and W+1 days
C-15 · actor: customer · main: 1, 2
1. book a room (check-in today+W, 1 night) → ★ accepted (or offered as free).
2. book a room (check-in today+W+1, 1 night) → ★ refused.
(If the product reads "W days ahead" as the check-out day, step 1 uses check-out today+W and step 2 check-out today+W+1; either reading passes.)

### S-C-15-3 Length: M and M+1 nights
C-15 · actor: customer · main: 1, 2
1. book a room (today+1 to today+1+M) → ★ accepted.
2. book a room (today+1 to today+2+M) → ★ refused.

### S-C-15-4 Dates are the hotel's dates
C-15 · actor: customer · main: 1 · secondary: 2
Pre: hotel X in time zone Pacific/Kiritimati (UTC+14). set the time to 12:00 UTC of a day d (X's date is d+1).
1. book a room (X, check-in d, 1 night) → ★ refused: d is yesterday for X.
2. book a room (X, check-in d+1, 1 night) → accepted.

### S-C-15-5 Check-out not after check-in
C-15 · actor: customer · main: 1
1. book a room (check-in today+5, check-out today+5) → ★ refused.

## C-16 My bookings with state

### S-C-16-1
C-16 · actor: customer · main: 1 · secondary: 2
Pre: K has B1 upcoming confirmed, B2 upcoming not confirmed, B3 cancelled, B4 past (set the time after its check-out).
1. view my bookings → ★ each booking with its state (confirmed, not confirmed, cancelled).
2. view profile → bookings split into upcoming (B1, B2), past (B4), cancelled (B3).

## C-17 Customer changes a booking

### S-C-17-1 Change dates and guests, waits again
C-17 · actor: customer · main: 1 · secondary: 2, 3
Pre: B of K confirmed by R, check-in today+10.
1. change a booking (B, today+11 – today+13, 1 guest) → ★ accepted; B shows the new dates and guests.
2. view my bookings → B is waiting for the hotel again.
3. view hotel bookings (R) → B with the new data, Confirm offered.

### S-C-17-2 Change hotel, city and room
C-17 · actor: customer · main: 1 · secondary: 2
Pre: B of K in X; hotel Y in another city with a free room C; receptionist RY of Y.
1. change a booking (B, city of Y, hotel Y, room C) → ★ accepted; B shows Y and C, waiting for confirmation.
2. view hotel bookings (RY) → B shown; R no longer has it as an active booking of X.

### S-C-17-3 Change window: just inside and just past
C-17 · actor: customer · main: 1, 2
Pre: B of K with check-in at moment T (X's check-in time on the check-in date, as the product shows it).
1. set the time to T − H hours − 1 hour; change a booking (B, guests) → ★ accepted.
2. set the time to T − H hours + 1 hour; change a booking (B, guests) → ★ refused, or no change offered.

### S-C-17-4 A change into a taken room is refused
C-17 · actor: customer · main: 1
Pre: room A taken by a confirmed booking for today+10 – today+12; B of K in room D.
1. change a booking (B, room A, today+10 – today+12) → ★ refused; B keeps its old data.

## C-18 Customer cancels

### S-C-18-1 Cancel, inside the window
C-18 · actor: customer · main: 1 · secondary: 2
1. set the time to T − H − 1 hour; cancel a booking (B) → ★ accepted; B cancelled.
2. view hotel bookings (R) → B cancelled.

### S-C-18-2 Past the window
C-18 · actor: customer · main: 1
1. set the time to T − H + 1 hour; cancel a booking (B) → ★ refused, or no cancel offered; B stays.

## C-19 Receptionist sees their hotel's bookings

### S-C-19-1 Only own hotel, card content
C-19 · actor: receptionist · main: 1 · secondary: 2
Pre: B1 of K in X (room A); B2 in hotel Y; a booking for visitor «Іван» in X made by R.
1. view hotel bookings (R) → ★ B1 and Іван's booking shown; B2 not.
2. — → each card shows dates, room, guests and whom it is for: K as a customer, Іван as a visitor without an account.

### S-C-19-2 Filters
C-19 · actor: receptionist · main: 1 · secondary: 2, 3, 4
Pre: in X: B1 (room A, today+5, K, confirmed), B2 (room C, today+20, K2, not confirmed).
1. view hotel bookings (state not confirmed) → ★ B2, not B1.
2. view hotel bookings (room A) → B1 only.
3. view hotel bookings (dates around today+20) → B2 only.
4. view hotel bookings (guest K2 by name) → B2 only.

### S-C-19-3 One hotel per receptionist
C-19 · actor: admin · main: 1
1. add staff (receptionist, e-mail, hotels X and Y together) → ★ not possible: only one hotel can be given (or refused).

## C-20 Confirm

### S-C-20-1
C-20 · actor: receptionist · main: 1 · secondary: 2
Pre: new booking B of K.
1. decide on a booking (B, confirm) → ★ B confirmed.
2. view my bookings (K) → B confirmed.

## C-21 Reject with reason

### S-C-21-1
C-21 · actor: receptionist · main: 1, 2
1. decide on a booking (B, reject, «Номер на ремонті») → ★ B rejected.
2. view my bookings (K) → ★ B rejected with the reason «Номер на ремонті».

### S-C-21-2 Reason required
C-21 · actor: receptionist · main: 1
1. decide on a booking (B, reject, empty reason) → ★ refused, a reason asked; B unchanged.

## C-22 Ask for a call

### S-C-22-1
C-22 · actor: receptionist · main: 1 · secondary: 2
1. decide on a booking (new B, ask to call) → ★ B shown as waiting for a call.
2. view my bookings (K) → B shows that the hotel asks for a call.

## C-23 Receptionist cancels or changes

### S-C-23-1 Change a confirmed booking: stays confirmed
C-23 · actor: receptionist · main: 1 · secondary: 2
Pre: B of K confirmed, in X.
1. change a booking (R: B, today+15 – today+17, another room of X) → ★ accepted; B confirmed with the new data.
2. view my bookings (K) → B confirmed with the new data.

### S-C-23-2 The hotel cannot be changed
C-23 · actor: receptionist · main: 1
1. change a booking (R: B, hotel Y) → ★ not offered or refused; B stays in X.

### S-C-23-3 Cancel a booking waiting for a call
C-23 · actor: receptionist · main: 1 · secondary: 2
Pre: B waiting for a call.
1. cancel a booking (R: B) → ★ B cancelled.
2. view my bookings (K) → B cancelled.

## C-24 Receptionist books for someone

### S-C-24-1 For a customer
C-24 · actor: receptionist · main: 1 · secondary: 2, 3, 4
Pre: customer K signed in elsewhere.
1. book for someone (R: K's e-mail, room A, today+8 – today+9, 1 guest) → ★ accepted.
2. view my bookings (K) → the booking shown.
3. view notifications (K) → unread count grew by one; a notification about a new booking.
4. read mail (K) → a letter about the new booking.

### S-C-24-2 For a visitor without an account
C-24 · actor: receptionist · main: 1 · secondary: 2
1. book for someone (R: visitor «Іван Петренко», phone, room A, today+8 – today+9) → ★ accepted.
2. view hotel bookings (R) → the card says it is for a visitor without an account.

## C-25 Receptionists are notified of customers' actions

### S-C-25-1 New, change, cancel
C-25 · actor: customer → receptionist · main: 2 · secondary: 3, 4, 5
Pre: R and R2 receptionists of X; RY of Y; note R's unread count n.
1. K book a room in X → accepted.
2. view notifications (R) → ★ count n+1; a notification about K's new booking. R2 likewise.
3. read mail (R) → a letter about it.
4. K change a booking; K cancel a booking → R gets a notification and a letter for each.
5. view notifications (RY) → nothing about these.

## C-26 Customers are notified of receptionists' actions

### S-C-26-1 Each decision reaches the customer
C-26 · actor: receptionist → customer · main: 1 · secondary: 2, 3
Pre: K's unread count n; three new bookings B1, B2, B3 of K; B4 confirmed.
1. R confirms B1 → ★ view notifications (K): count n+1, a notification about the confirmation.
2. R asks to call on B2; rejects B3 with «Немає місць»; changes B4; cancels B4 → K gets one in-app notification and one letter (read mail) for each; the rejection shows its reason.
3. — → the bell's unread count equals the unread notifications.

## C-27 One review after check-out

### S-C-27-1 Review a past stay
C-27 · actor: customer · main: 2 · secondary: 1, 3
Pre: B of K confirmed, check-out today+3. 
1. view my bookings → no review offered on B.
2. set the time after B's check-out; leave a review (B, Rmax stars, «Чудово») → ★ accepted.
3. open a hotel (X, as guest) → the review is shown without waiting for moderation.

### S-C-27-2 Only once, unchangeable
C-27 · actor: customer · main: 1
Pre: S-C-27-1 done.
1. leave a review (B again) and try to change the review → ★ both refused or not offered; the first review stays as it was.

### S-C-27-3 Both parts optional
C-27 · actor: customer · main: 1, 2
Pre: two past stays B1, B2 of K.
1. leave a review (B1, stars only) → ★ accepted.
2. leave a review (B2, comment only) → ★ accepted.

### S-C-27-4 Stars on the limit and past it
C-27 · actor: customer · main: 1, 2
1. leave a review (past B, Rmin stars) → ★ accepted; leave a review is not possible with Rmin−1 or Rmax+1 stars (send directly) → ★ refused.

## C-28 Hotel score

### S-C-28-1
C-28 · actor: guest · main: 1
Pre: two reviews of X with stars s1 and s2 (and one with a comment only).
1. open a hotel (X) → ★ score is (s1+s2)/2 (rounding as the product shows), on the scale Rmin–Rmax.

## C-29 Profile

### S-C-29-1 Profile content for each role
C-29 · actor: customer, receptionist, admin · main: 1
1. view profile (K, R, admin) → ★ each shows photo, first and last name with the role, e-mail, phone, and a way to change the password.

### S-C-29-2 E-mail change confirmed with a code
C-29 · actor: customer · main: 2 · secondary: 1, 3
1. edit profile (K, e-mail, new@example.com) → a code awaited; read mail (new@example.com) → a code of D digits.
2. enter a confirmation code → ★ accepted; view profile shows new@example.com.
3. sign in (new@example.com) works; sign in (old e-mail) is refused.

### S-C-29-3 E-mail not changed without the code
C-29 · actor: customer · main: 1
1. edit profile (K, e-mail, other@example.com), enter a wrong code → ★ refused; view profile still shows the old e-mail.

### S-C-29-4 Phone, photo, password
C-29 · actor: customer · main: 3 · secondary: 1, 2
1. edit profile (phone) → shown.
2. edit profile (photo) → shown.
3. edit profile (password) → ★ sign in with the new password works, with the old one is refused.

## C-30 Change or cancel from the profile

### S-C-30-1
C-30 · actor: customer · main: 1
1. view profile (K) → ★ upcoming booking B offers change and cancel; cancel a booking (B) from there → B moves to cancelled.

## C-31 First admin

### S-C-31-1
C-31 · actor: admin · main: 1
Pre: a freshly installed product; the first admin's credentials as the installation gives them.
1. sign in (first admin) → ★ admin area.

## C-32 Hotels and rooms

### S-C-32-1
C-32 · actor: admin · main: 1, 2 · secondary: 3
1. manage a hotel (new hotel «Дніпро Центр», Дніпро, Europe/Kyiv, amenities, photos) → ★ accepted.
2. manage a room (that hotel, «101», «Стандарт», 2 guests, 1 200 ₴) → ★ accepted.
3. list hotels (guest, Дніпро) → the hotel listed; search rooms shows room 101 at 1 200 ₴.

### S-C-32-2 Price change is seen
C-32 · actor: admin · main: 1
1. manage a room (101, price 1 500 ₴); search rooms (guest) → ★ 1 500 ₴ per night shown.

## C-33 Staff

### S-C-33-1 Add a receptionist and an admin
C-33 · actor: admin · main: 1, 2
1. add staff (receptionist, r1@example.com, X) → ★ accepted; after R1's first sign-in R1 sees X's bookings.
2. add staff (admin, a2@example.com) → ★ accepted; A2 signs in to the admin area.

### S-C-33-2 Block, unblock, archive
C-33 · actor: admin · main: 1 · secondary: 2, 3
1. set staff state (R1, block) → ★ R1 shown as blocked.
2. — → R1 cannot sign in or act on X's bookings.
3. set staff state (R1, unblock) → R1 shown active and can sign in; set staff state (R1, archive) → shown as archived and R1 cannot sign in.

## C-34 Reports

### S-C-34-1 Nights and revenue belong to the period of the stay
C-34 · actor: admin · main: 2 · secondary: 1, 3, 4
Pre: set the time in November; K books room A of X at 1 000 ₴ per night for 30 Nov – 3 Dec (3 nights); R confirms it.
1. build a report (per hotel, November) → X: 1 night, 1 000 ₴.
2. build a report (per hotel, December) → ★ X: 2 nights, 2 000 ₴.
3. build a report (per receptionist, December) → a row for R.
4. download the CSV of step 2 → a CSV file with the same rows and figures.

## C-35 Admin has no bookings

### S-C-35-1
C-35 · actor: admin · main: 1 · secondary: 2
1. look for an area (admin, bookings) → ★ not offered.
2. send directly (as admin: decide on a booking, book for someone) → refused.

## C-36 Ukrainian and hryvnia

### S-C-36-1
C-36 · actor: guest · main: 1 · secondary: 2
1. open the product; search rooms → ★ the interface is in Ukrainian; prices in hryvnia with ₴.
2. fill guests 1 and a price filter → the filled values show their units in words («1 гість», «… ₴ за ніч»), not bare numbers.

## C-37 Desktop and mobile

### S-C-37-1
C-37 · actor: guest, customer · main: 1
1. open the product (mobile); search rooms; sign in (K); book a room → ★ every step can be done on the mobile size as on desktop.

## C-38 Not now

### S-C-38-1
C-38 · actor: customer · main: 1
1. book a room; view my bookings; view profile → ★ no payment is asked or offered; no loyalty programme shown.

---

## Rules for every driver

1. **Parameters.** The driver author reads H, W, M, P, D, Rmin, Rmax from the product itself (its
   configuration, code or what its UI shows), never from another product or any outside package, and
   records each value with its source (file and line, or the screen). If the product has no such limit,
   the parameter is "none" and every scenario of that limit is recorded as missing. All products' values
   go into one table in the report.

2. **Setting the time.** The driver uses the first of these that the product allows, the same order for
   every product:
   (a) the product's own way to set its clock;
   (b) running the product's backend under a substituted clock from outside, without changing the
   product's code;
   (c) writing rows with shifted dates directly into the product's database, for preconditions only (for
   example a past stay), never to produce or check an outcome.
   If none works, the scenario is recorded as **not checkable** with the reason; this is a fourth result,
   separate from missing, and its count per product is reported. Every time-dependent result records
   which of (a), (b), (c) was used.

3. **Check-in time of day (N-02).** Use the check-in time the product shows; if it shows none, the one in
   its code or configuration; if there is none, 00:00 in the hotel's time zone. Record which one was used.
