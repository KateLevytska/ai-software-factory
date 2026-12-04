# Booking a room (dialogs over `/hotels/:id`)

Mockup: `frontend/public/mockups/booking.html` · pattern `resource-details` (DEF-UI-06), dialogs · UC-3, UC-7, F-22.

## 1. Purpose

A room's card opens its dialog: a guest sees every photo, the facts and the price of the stay and books it. A visitor without a session is asked to sign in; a customer without a phone is asked for it; the result is said in the same place. The main action is «Забронювати».

## 2. Layout

One dialog over the hotel page; the sign-in question, the phone question and the result replace its content in the same place (they are not new pages).

- **375 px.** The dialog takes the screen's width minus 16 px on each side; its header (the title, «Закрити»), the content in one column, the footer with the buttons one under another, the main one first (the first button of the footer goes last on phones). The content scrolls inside the dialog, never the page sideways. In the room's dialog: the large photo, its four thumbnails, the facts, the features, the stay's summary.
- **1280 px.** A room's dialog is 48 rem wide: the photos on the left half, on the right half the category and facts, the description, the features and the summary of the stay; the footer's buttons at the right. The other dialogs are 32 rem wide.
- Spacing: 16 px in the dialog, 64 px between the states of the prototype (the product shows one).

## 3. Surfaces

Every dialog lies on `canvas` (`bg-canvas on-canvas`) over the mask drawn on the `scrim`; its fields and the summary are `canvas` too. No colour of its own.

## 4. Main action

«Забронювати», `ht-button` `primary`, the only filled action of a dialog: in the room's dialog, in the phone question (disabled until the phone is valid, DEF-FLD-10), and — busy — while the request runs. In the other states the main action is the one that answers them: «Увійти» (`primary` link) for a visitor, «Знайти» for a taken room, «Повторити» for a failed request, «Бронювання» (`primary` link) when booked. Every other button is `secondary`.

## 5. What is shown

The room's dialog, in the order of `emphasis`: the photos (all of them: the chosen one large, the others as thumbnails; the default picture when the room has none); the facts (category, rooms · guests · area, the description of at most `domain.resources.unitDescriptionMaxLength` characters, features as icon and word); the stay and its price (check-in with the hotel's check-in time, check-out, guests, the price per night, the total for the nights); «Забронювати». A receptionist and an admin are not offered the booking: the room card's action reads «Докладніше» and the dialog has only «Закрити» (`#dialog-room-staff`).

- **Sign-in required.** «Увійти» (primary), «Зареєструватися», «Головна»; after signing in or registering the person is on the same hotel with the same dates and guests.
- **Phone question.** For a customer without a phone in their account: the field (its words «Телефон», the example «наприклад, +380501234567»); a phone outside DEF-ACC-10 shows «Телефон у форматі +380XXXXXXXXX» at the field and sends nothing; a 422 of the API for the phone shows the same text at the field. «Назад» returns to the room. A customer who has a phone books at once; after the first booking they are not asked again.
- **Busy.** «Забронювати» busy and disabled: a second press sends nothing.
- **Room taken.** `ht-alert` that names the room; the rooms are searched again («Знайти» closes the dialog and runs the search).
- **Failed request.** `ht-alert`: nothing was booked; «Повторити».
- **Booked.** `ht-alert` `info` says the booking waits for the hotel and that the guest is told in the app and by e-mail; the summary of the stay; «Бронювання» leads to the customer's bookings.

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| the room's name (the dialog's title, the taken room's message) | `roomName` |
| the category | `category` |
| «1 кімната», «2 гості», «22 м²» | `rooms`, `guests`, `area` |
| the room's description | `roomDescription` |
| «10 гру 2026», «13 гру 2026» | `checkIn`, `checkOut` (the dates of the hotel's time zone) |
| «14:00» | `checkInTime` (the hotel's check-in time) |
| «2 гості» in the summary | `guests` |
| «3 200 ₴» | `pricePerNight` — by the shared price formatter in `identity.currency` |
| «3 ночі» | `nights` |
| «9 600 ₴» | `priceForStay` — the same formatter |

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#dialog-room` | The room's dialog | Photos, facts, the stay, «Забронювати»; the same for a visitor |
| `#dialog-room-staff` | A receptionist or an admin | The card with «Докладніше»; the dialog with «Закрити» only |
| `#dialog-signin` | Sign-in required | «Головна», «Зареєструватися», «Увійти» |
| `#dialog-phone` | The phone question | The field, «Назад», «Забронювати» disabled |
| `#dialog-phone-error` | A phone outside the format | The error at the field (`aria-invalid`), «Забронювати» disabled, nothing sent |
| `#dialog-busy` | The request runs | «Забронювати» busy (spinner) and disabled |
| `#dialog-taken` | Room taken meanwhile | The alert names the room; «Закрити», «Знайти» |
| `#dialog-failed` | Failed request | The alert, «Закрити», «Повторити» |
| `#booked` | Booked | The `info` alert, the summary, «Закрити», «Бронювання» |

The prototype's fields cannot show a typed value, so the phone's states show the field as drawn; the frontend keeps what was typed. Closing (×, Escape, a click outside) never books.

## 7. Components

`ht-dialog` (`wide`), `ht-room-details`, `ht-room-photos`, `ht-stay-summary`, `ht-photo`, `ht-badge`, `ht-amenity-list` (`features`), `ht-text-field`, `ht-alert` (default, `info`), `ht-button`, `ht-link-button`, `ht-room-card`, `ht-icon`.

New or changed in this task: the same as `hotel.md` (`ht-room-details`, `ht-room-photos`, `ht-stay-summary`, `ht-dialog` `wide`).

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| «Увійти» | `/mockups/login.html` | `/login`, with the return path to this hotel, dates and guests |
| «Зареєструватися» | `/mockups/register.html` | `/register`, with the same return path |
| «Головна» | `/mockups/home.html` | `/` |
| «Бронювання» | `#` (the customer's bookings are D-07) | `/profile` (the tab of upcoming bookings) |
| «Докладніше» | `/mockups/booking.html#dialog-room-staff-open` | no route: opens the room's dialog |

## 9. Text

«Забронювати», «Закрити», «Назад», «Знайти», «Повторити», «Увійти», «Зареєструватися», «Головна», «Бронювання», «Докладніше»; «Увійдіть, щоб забронювати», «Вкажіть телефон», «Телефон», «наприклад, +380501234567», «Телефон у форматі +380XXXXXXXXX», «Номер зайнято», «Не вдалося забронювати», «Бронювання створено», «Чекаємо на відповідь готелю»; the summary's «Заїзд», «Виїзд», «Гості», «За ніч», «Разом за 3 ночі».
