# Abstract actions

Each action names what a person (or the test harness) does. A driver per product turns it into that
product's own calls. "Refused" always means: the product shows the person that it did not do it, with
the reason (in Ukrainian; meaning is checked, not words). A session stands for a person using the
product in one browser.

| action | actor | inputs | what it returns to the scenario |
| --- | --- | --- | --- |
| set the time | harness | a moment (date and time with its zone) | the product treats that moment as now |
| open the product | guest | screen size (desktop or mobile) | a guest session showing the home page; what the home page shows (popular hotels) |
| register a customer | guest | session, first name, last name, e-mail, password, password confirmation | accepted (a confirmation code is awaited) or refused with the reason or field errors |
| enter a confirmation code | any | session, e-mail, code | accepted or refused with the reason |
| read mail | harness | e-mail address | the letters sent to that address (meaning of each, codes it contains) |
| sign in | any | session, e-mail, password | a signed-in session with its role and the area shown, or refused with the reason |
| send directly | any | session (or none), the operation a person of some role does (sign in, register, book, decide on a booking, add staff, build a report …), its inputs — sent to the service without using the screens | done, or refused with the reason (for an e-mail: an error on the e-mail) |
| enter an e-mail in a form | any | session, the form (sign-in, registration, profile e-mail, staff, booking for a person), e-mail | the field error shown, and whether anything reached the service |
| sign out | any | session | a guest session; protected areas no longer open |
| list hotels | any | session, city or hotel name, check-in, check-out, guests, price range per night, amenities, sort (popularity, price), page | hotel cards (name, price from, link), number of pages, the filters offered |
| open a hotel | any | session, a hotel card's link or a hotel | the hotel page: photos, about, amenities, score, reviews, the dates and guests it shows |
| search rooms | any | session, hotel (or city), check-in, check-out, guests, rooms, category | room cards with price per night and for the stay, or refused with the reason |
| open a room | any | session, room card | the room's details with a Book option |
| book a room | customer or guest | session, room, check-in, check-out, guests, phone (optional) | accepted with a booking and its state; or asked for a phone; or asked to sign in or register (guest); or refused with the reason |
| view my bookings | customer | session | the customer's bookings with state, grouped upcoming / past / cancelled, and the actions offered on each |
| change a booking | customer or receptionist | session, booking, any of city, hotel, room, check-in, check-out, guests | accepted with the booking's new data and state, or refused with the reason |
| cancel a booking | customer or receptionist | session, booking | accepted with the booking shown as cancelled, or refused with the reason |
| view hotel bookings | receptionist | session, filters (dates, room, state, guest) | booking cards (dates, room, guests, for whom, state, actions offered) |
| decide on a booking | receptionist | session, booking, decision: confirm, ask to call, or reject with a reason | accepted with the booking's new state, or refused with the reason |
| book for someone | receptionist | session, room, check-in, check-out, guests, a customer's e-mail or a visitor's name and phone | accepted with a booking, or refused with the reason |
| view notifications | any signed-in | session | the unread count on the bell and the notifications (meaning of each) |
| leave a review | customer | session, booking, stars (optional), comment (optional) | accepted with the review shown, or refused / not offered |
| view profile | any signed-in | session | photo, first and last name, role, e-mail, phone, the actions offered |
| edit profile | any signed-in | session, field (photo, name, e-mail, phone, password), new value | accepted, or a confirmation code awaited (e-mail), or refused with the reason |
| manage a hotel | admin | session, hotel data (name, city, time zone, about, amenities, photos) or a change of it | accepted with the hotel, or refused |
| manage a room | admin | session, hotel, room data (name or number, category, capacity, price per night, photos) or a change of it | accepted with the room, or refused |
| add staff | admin | session, role (receptionist or admin), e-mail, hotel (for a receptionist) | accepted with the staff member, or refused with the reason |
| set staff state | admin | session, staff member, block / unblock / archive | accepted with the state shown, or refused |
| build a report | admin | session, kind (per receptionist, per hotel), period | the rows shown and a downloadable CSV file |
| look for an area | any | session, the area (for example bookings, staff, reports) | shown or not offered |

## Shorthands used in preconditions

- **a ready hotel X** = admin `manage a hotel` (city, time zone) and `manage a room` for its rooms.
- **a customer K** = `register a customer`, `read mail`, `enter a confirmation code`, `sign in`, `edit profile` (phone).
- **a receptionist R of X** = admin `add staff` (receptionist, e-mail, X); R follows whatever first sign-in the product needs (`read mail`, `enter a confirmation code`, `edit profile`), then `sign in`.
- **a booking B of K** = K `book a room` in X, accepted.
