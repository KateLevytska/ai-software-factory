# Checklist of the first release — YourChoice

Sources: `brief.md` (B) and `decision-sheet.md` (D). Every row quotes the sentence it comes from.
Values the brief names only by a variable path (for example `domain.stay.maxNights`) are not given in
either file; scenarios use them as parameters (see "Not decided by the owner", N-01).

| id | role | capability | source |
| --- | --- | --- | --- |
| C-01 | guest | Without an account, searches rooms for a stay (check-in, check-out, number of guests) and sees the price per night and for the stay | B: "Guest — browses rooms and prices without an account." / "Search rooms for a stay (check-in, check-out, number of guests) with the price per night and for the stay." |
| C-02 | any visitor | Sees a list of every hotel; searches it by a city or a hotel, dates and guests; filters by price per night and amenities; sorts by popularity or price; the list is split into pages of `domain.pages.hotels`; each card shows the hotel's price from and links to the hotel's page keeping the dates and guests | B: "A list of every hotel for every visitor: a search by a city or a hotel, dates and guests; filters by the price per night and amenities … sorted by popularity or price; `domain.pages.hotels` a page; a card per hotel with its price from and a link to its page that keeps the dates and guests." |
| C-03 | any visitor | Must NOT be offered a stars filter in the hotel list | B: "(no stars filter: the owner's decision of 22.11)"; D: "Stars filter in the hotel list — No" |
| C-04 | any visitor | Opens a hotel's page: photos, about with amenities, a search of its free rooms (dates, guests, rooms, category), room cards with price per night and for the stay; a room's details open with a Book option | B: "A page of every hotel: photos, about with amenities, a search of its free rooms (dates, guests, rooms, category) and their cards with the price per night and for the stay; a room's details open in a dialog with a Book button." |
| C-05 | guest | Who tries to book is asked to sign in or register and afterwards is back at the same hotel and dates | B: "A visitor who books is asked to sign in or register and comes back to the same hotel and dates." |
| C-06 | any visitor | Sees popular hotels on the home page | D: "Scope of the first release — … popular hotels on the home page …" |
| C-07 | guest | Registers as a customer with first name, last name, e-mail, password and its confirmation, and proves the e-mail with a code of `accounts.confirmationCodeDigits` digits sent by mail | B: "A customer registers with a first name, a last name, an e-mail and a password with its confirmation …" / "A person proves the e-mail is theirs with a code of `accounts.confirmationCodeDigits` digits" |
| C-08 | every role | Signs in at one shared sign-in page with e-mail and password only, never choosing a role; lands in the area of the role the account has | B: "One sign-in page `/login` for every role. The client sends only e-mail and password, never a role or portal. The backend determines the role from the account and returns it with the session; the frontend navigates to the appropriate area." |
| C-09 | every role | A malformed e-mail in any e-mail form (sign-in included) shows a field error saying what is wrong and nothing is submitted; the same malformed e-mail sent directly to the service, bypassing the form, is refused with an error on the e-mail | B: "Every e-mail form, including login, explicitly validates … Invalid input shows a field error and sends no request." / "The API independently validates the same accepted e-mail format, including on login … A direct API call cannot bypass this rule." D: "every error says what is wrong and what to do" |
| C-10 | every role | A person cannot perform another role's operations, even by addressing the service directly | B: "Protected API operations independently enforce permissions." / "protected API operations enforce the authenticated account's permissions." |
| C-11 | customer | Signs out | B: "… and can sign out." |
| C-12 | customer | Books a free room for a stay; the booking is shown as waiting for the hotel (not confirmed) | B: "Book a free room. The booking waits for the hotel: not confirmed → …" |
| C-13 | customer | Without a phone in the account is asked for one when booking | D: "a customer without a phone in their account is asked for it when they book" |
| C-14 | customer | The front desk never has two guests for one room and night | B: "the front desk must never have two guests for one room and night." |
| C-15 | guest, customer | Stays are accepted only if they start today or later (the hotel's date), at most `domain.stay.windowDays` days ahead, at most `domain.stay.maxNights` nights | B: "Every hotel has its own time zone; dates are the hotel's dates." / "Stays start today or later, at most `domain.stay.windowDays` days ahead, at most `domain.stay.maxNights` nights." |
| C-16 | customer | Sees their bookings with their state, in the profile split into upcoming, past and cancelled | B: "See my bookings with their state." / "A customer also sees their bookings there — upcoming, past, cancelled — and changes or cancels them." |
| C-17 | customer | Changes a booking (city, guests, dates, hotel, room) until `domain.stay.changeWindowHours` hours before check-in; the changed booking waits for confirmation again | B: "The customer may change it (city, guests, dates, hotel, room) or cancel it until `domain.stay.changeWindowHours` hours before check-in; a change waits for confirmation again." |
| C-18 | customer | Cancels a booking until `domain.stay.changeWindowHours` hours before check-in | same sentence as C-17 |
| C-19 | receptionist | Works at exactly one hotel and sees every booking of that hotel (and only it), filtered by dates, room, state and guest; each card shows dates, room, guests and whom it is for — a customer or a visitor without an account | B: "Receptionist — works at the hotel assigned to them …; sees the bookings of that hotel" / "A receptionist's page with every booking of their hotel: a filter by dates, room, state and guest; a card with the dates, the room, the guests and whom the booking is for — a customer or a visitor without an account"; D: "A receptionist works at one hotel" |
| C-20 | receptionist | Confirms a new booking | B: "Confirm on a new booking" |
| C-21 | receptionist | Rejects a new booking with a reason; the customer sees the reason | B: "rejects it with a reason the customer sees" / "(reject with a reason or ask to call from its menu)" |
| C-22 | receptionist | Asks for a call on a new booking | B: "or the receptionist asks for a call" |
| C-23 | receptionist | Cancels or changes a confirmed booking or one waiting for a call; the hotel cannot be changed; after the receptionist's change the booking stays confirmed | B: "Cancel and Change (as the customer's, the hotel fixed; the receptionist's change stays confirmed) on a confirmed one or one waiting for a call" |
| C-24 | receptionist | Creates a booking of their hotel for a customer or for a visitor without an account; a customer it is made for gets an in-app notification and a letter | B: "a booking created by the receptionist for a customer or a visitor."; D: "Yes: the customer gets a notification in the app and a letter about the new booking" |
| C-25 | receptionist | Is notified in the app (bell with unread count) and by e-mail of a customer's new, changed or cancelled booking of their hotel | B: "Notifications in the app (a bell with the unread count) and by e-mail: what the customer did (a new, changed or cancelled booking) to the receptionists of its hotel" |
| C-26 | customer | Is notified in the app (bell with unread count) and by e-mail of a receptionist's confirmation, request to call, rejection with its reason, change or cancellation | B: "what a receptionist did (a confirmation, a request to call, a rejection with its reason, a change or a cancellation) to the customer." |
| C-27 | customer | After check-out leaves one review of the stay from its booking card: stars and comment both optional; it cannot be changed; it is published without moderation | B: "After check-out a customer leaves one review of the stay from its booking card: stars and a comment, both optional; it cannot be changed, is published without moderation" |
| C-28 | any visitor | Sees a hotel's score as the mean of the stars on the scale `fields.ratingMin`–`fields.ratingMax` | B: "the hotel's score is the mean of the stars on the rating scale (`fields.ratingMin`–`fields.ratingMax`)." |
| C-29 | every signed-in role | Has a profile: photo, first and last name with the role, e-mail (a change is confirmed with a code), phone, password | B: "A profile page for every signed-in user: photo, first and last name with the role, e-mail (a change is confirmed with a code), phone, password." |
| C-30 | customer | Changes or cancels bookings from the profile | B: "A customer also sees their bookings there … and changes or cancels them." |
| C-31 | admin | Signs in with the first admin account that exists after installation | B: "The first admin account exists after installation." |
| C-32 | admin | Manages hotels and rooms | B: "Admin — manages hotels and rooms." |
| C-33 | admin | Adds receptionists (each assigned to one hotel) and admins by e-mail; blocks, unblocks and archives them | B: "An admin manages the staff — adds receptionists (each assigned to a hotel) and admins by e-mail, blocks, unblocks and archives them" |
| C-34 | admin | Builds reports for a period per receptionist and per hotel, downloadable as CSV; nights and revenue belong to the period by the stay | B: "builds reports for a period: per receptionist and per hotel, downloadable as CSV"; D: "By the stay: the nights that fall inside the period and their share of the price (a booking made in November for a stay in December counts in December)" |
| C-35 | admin | Must NOT have a bookings area | D: "No: in the first release an admin has no bookings area; bookings are handled by the receptionists and the customers" |
| C-36 | every role | The interface is in Ukrainian and prices are in hryvnia shown as ₴; a filled number shows its unit in words | B: "the UI in the product's language"; D: "UI language — Ukrainian (`uk-UA`)", "Currency — Ukrainian hryvnia, `UAH`, shown as `₴`", "a filled number shows its unit in words («1 гість», «2 200 ₴ за ніч»), never a bare number" |
| C-37 | every role | Uses the product in a desktop browser and a mobile browser | B: "Web client for desktop and mobile browsers" |
| C-38 | any visitor | Must NOT be able to pay, use a channel manager or a loyalty programme | B: "Not now — Payments, channel managers, loyalty programmes."; D: "Not in the first release" |

## Not decided by the owner

Points the files leave open. No scenario expects a particular answer to them; a scenario that passes
through one expects only what holds for any sensible decision.

| id | open point | sentence that leaves it open |
| --- | --- | --- |
| N-01 | The values of `domain.stay.changeWindowHours`, `domain.stay.windowDays`, `domain.stay.maxNights`, `domain.pages.hotels`, `accounts.confirmationCodeDigits`, `fields.ratingMin`, `fields.ratingMax`. Scenarios take them as parameters H, W, M, P, D, Rmin, Rmax supplied per product | B: "every value it sets … has one home, the product's variables … the brief names them by their paths." |
| N-02 | The hotel's check-in and check-out time of day, so the exact moment "H hours before check-in" | B: "until `domain.stay.changeWindowHours` hours before check-in" |
| N-03 | Whether a booking that is not yet confirmed holds the room against other bookings, and whether a rejected or cancelled booking frees it | B: "Book a free room. The booking waits for the hotel" |
| N-04 | What "popularity" is when sorting, and which hotels are "popular" on the home page | B: "sorted by popularity or price"; D: "popular hotels on the home page" |
| N-05 | How the price for the stay is made (same price every night or not) and what "price from" is | B: "with the price per night and for the stay"; "its price from" |
| N-06 | The accepted e-mail format (the "agreed" regular expression) beyond plainly malformed input | B: "validates the agreed e-mail format with a reusable regular expression" |
| N-07 | Password length and complexity rules | B: "Preserve reference password length and complexity rules" (the rules are not in the files) |
| N-08 | What blocking and archiving a staff member does beyond the state shown, and whether either is reversible for archiving | B: "blocks, unblocks and archives them" |
| N-09 | Whether an unconfirmed e-mail may sign in or book; code lifetime and attempt limits | B: "A person proves the e-mail is theirs with a code" |
| N-10 | Which booking states a report counts and which columns it has | B: "builds reports for a period: per receptionist and per hotel" |
| N-11 | Whether the change window also binds the receptionist | B: "Cancel and Change (as the customer's, the hotel fixed …)" |
| N-12 | What happens to a booking waiting for a call that the customer changes, and whether the customer can act on a rejected booking | B: "a change waits for confirmation again" |
| N-13 | What the receptionist's filter "guest" matches (name, e-mail, phone) | B: "a filter by dates, room, state and guest" |
| N-14 | Which fields of a hotel and a room an admin sets, and whether hotels/rooms can be removed | B: "Admin — manages hotels and rooms." |
| N-15 | How notifications are marked read | B: "a bell with the unread count" |
| N-16 | Whether a review may be left with neither stars nor comment, and how a hotel with no stars shows its score | B: "stars and a comment, both optional" |
| N-17 | Whether the hotel search accepts a room count, and how "rooms" and "category" restrict the hotel page search | B: "a search of its free rooms (dates, guests, rooms, category)" |
| N-18 | Whether the receptionist's own booking for a visitor starts confirmed | B: "a booking created by the receptionist for a customer or a visitor." |
| N-19 | Fonts, exact colour shades, logo design | D: "Fonts — Not set by the owner"; "the exact shades are the team's choice" |
