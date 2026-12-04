# Бронювання готелю (`reception`)

Mockup: `frontend/public/mockups/reception.html`. Task F-29 (UC-15); the answers, the change and the new booking are `reception-booking`. Pattern `staff-desk` (DEF-UI-08), route `/reception`, for a receptionist only.

## 1. Purpose

A receptionist sees the bookings of their hotel (or hotels), narrows them and acts on each card by its state. Main action of the page: «Створити» (a new booking).

## 2. Layout

- 375 px: the heading with the role and the lead; the filter as a white card, its fields one under another, «Знайти» full width; the count and «Створити»; the cards one column, a card's actions one under another, full width; the pager.
- 1280 px: the filter in one row (period, hotel — only for one who serves several —, room, states, guest, «Знайти»), tops aligned; under it the count on the left and «Створити» on the right; the cards three to a row (two from `md`) of one height, the actions at the card's bottom, wrapping when they do not fit; the pager.

## 3. Surfaces

The page is `scrim` over `profile-background`. Cards are `glass` (`on-glass`); the filter's fields, the menu «Ще» and the toasts are `canvas` (`on-canvas`); on phones the filter is a `canvas` card.

## 4. Main action

«Створити» (`ht-link-button` `primary` in the prototype, a button that opens the dialog in the product): the only filled button of the page's head. «Знайти» is `secondary`. On a card «Підтвердити» is filled (one filled button per card, as in `my-bookings`); the other actions are `secondary`, «Скасувати» is `danger`.

## 5. What is shown

In the order of `emphasis`: the number of bookings and the filters; each card — the state on its own line, the period with the nights, the hotel (only one who serves several), the room, the guests, «Клієнт <name>» or «Відвідувач <name>», the phone on a line of its own with its icon (omitted when there is none: the frontend leaves the `phone` slot out); then the actions of the card by its state:

| State | Badge | Actions |
| --- | --- | --- |
| `REQUESTED` | warning «Очікує підтвердження» | «Підтвердити»; in «Ще»: «Попросити зателефонувати», «Відхилити з причиною» |
| `NEEDS_CALL` | warning «Потрібен дзвінок» | «Підтвердити», «Змінити»; in «Ще»: «Відхилити з причиною», «Скасувати» (danger) |
| `CONFIRMED` | success «Підтверджено» | «Змінити», «Скасувати» |
| `IN_PROGRESS` | info «Триває проживання» | none |
| `COMPLETED` | neutral «Завершено» | none |
| `CANCELLED` | neutral «Скасовано» | none |
| `REJECTED` | danger «Відхилено» | none |

An action is shown only when the booking's actions of the API have it. Left out on purpose: the number of bookings per guest, prices, the reason of a rejection (it is the customer's).

Text with a variable and the variable it names (DEF-DS-06): «Вітаємо, `fullName` (`role`)»; the count `bookingsCount` («14 бронювань», «3 бронювання» — the plural by `identity.locale`) and, once a period is chosen, «на `periodRange`»; on a card `stayRange`, `nights`, `roomName`, `guests`, `guestName`, `phone`, `state`, and `hotelName` (several hotels); in the `#empty` state nothing else.

Prototype limits: the period field always shows a sample range (a field cannot show an empty or typed value); the product shows its placeholder «Заїзд — виїзд» until a period is chosen (`domain.desk.defaultPeriod` is `none`) and keeps typed values.

## 6. States

`#loaded` (one hotel: a customer and a visitor for `REQUESTED`, `NEEDS_CALL`, `CONFIRMED`), `#inactive` (the states without actions, for both), `#several` (several hotels: the hotel filter and the hotel on a card; a period chosen), `#menu` («Ще» open), `#calendar` (the period's calendar open), `#opened` (a booking opened from its notification: the list shows it; «Усі» returns to the full list), `#empty` («Бронювань не знайдено», «Скинути»), `#loading` («Знайти» busy, skeleton cards), `#error` (a failed request, «Повторити»).

## 7. Components

`ht-page-head`, `ht-desk-filter`, `ht-booking-grid`, `ht-booking-card` `desk`, `ht-badge`, `ht-button`, `ht-link-button`, `ht-menu`, `ht-pager`, `ht-empty-state`, `ht-error-state`, `ht-skeleton-card` `desk`, `ht-date-range-field`, `ht-select-field`, `ht-multiselect-field`, `ht-text-field`. Added: `ht-desk-filter`, `ht-booking-grid`, `ht-skeleton-card` `desk`; `ht-booking-card` `desk` got the slots `state`, `dates`, `nights`, `room`, `guests`, `hotel`, `guest`, `phone`.

## 8. Links

«Підтвердити» → `reception-booking.html#dialog-confirm`; «Змінити» → `#change`; «Скасувати» → `#dialog-cancel`; «Створити» → `#dialog-new-visitor` (`#dialog-new-hotel` for several hotels). In the product these open the dialogs and the change page of `/reception`. The items of «Ще» are buttons that open `#dialog-call` and `#dialog-reject`. The signed-in user's header leads to the routes of the shell.

## 9. Text

«Вітаємо, … (…)», «Бронювання вашого готелю» / «Бронювання ваших готелів», «Номер», «Стан», «Готель», «Ім'я або телефон гостя», «Знайти», «Створити», «Підтвердити», «Змінити», «Скасувати», «Ще» (name «Інші дії»), «Клієнт», «Відвідувач», «Бронювань не знайдено», «Скинути», «Не вдалося завантажити бронювання», «Повторити», «Бронювання зі сповіщення», «Усі».
