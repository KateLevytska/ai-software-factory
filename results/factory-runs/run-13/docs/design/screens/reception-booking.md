# Відповіді, зміна й нове бронювання (`reception-booking`)

Mockup: `frontend/public/mockups/reception-booking.html`. Tasks F-30 (UC-16), F-31 (UC-17), F-32 (UC-18): everything a receptionist does from `/reception` besides reading the list. Pattern `staff-desk`.

## 1. Purpose

A receptionist answers a booking (confirm, ask to call, reject with a reason), cancels or changes one, and books a room for a customer or a visitor. Main actions: «Підтвердити» (F-30), «Змінити» (F-31), «Створити» (F-32).

## 2. Layout

- Answers and cancellation: a dialog (32 rem; full width minus the margin on phones) — title, the question, for a rejection the reason field with its counter, then «Скасувати»/«Назад» and the action (on phones the action first, one under another).
- Change: a page of `/reception` on the customer's cascade form with the hotel fixed. 375 px: the steps one under another, then «Нова вартість», the notice and the buttons; 1280 px: the steps on the left, «Нова вартість» in a 22 rem column on the right.
- New booking: a dialog over the front desk; who it is for (two segments), the hotel (only for one who serves several), the guest's data, guests and dates in one row (a column on phones), the free room with its price, the notice and the price of the stay.

## 3. Surfaces

The page is `scrim` over `profile-background`; the cascade form is `glass` (`on-glass`); dialogs, their fields and alerts, toasts and the cards' menu are `canvas` (`on-canvas`); the cards under a toast are `glass`.

## 4. Main action

One filled button per place: «Підтвердити» in the question of a confirmation, «Змінити» in the form and in its question, «Створити» in the dialog of a new booking, each `ht-button` `primary`, disabled while its form is not valid and busy while it sends (DEF-FLD-10). «Попросити» (call) is `primary`; «Відхилити» and «Скасувати» (a cancellation) are `danger`; «Скасувати» and «Назад» are `secondary` and close without sending (as ×, Escape and a click outside).

## 5. What is shown

- **Confirm / call / reject / cancel** (DEF-UI-14): the question names the booking (guest, period, room) and what the guest is told; a visitor's booking notifies nobody, so for a visitor the last sentence is left out. A rejection asks for the reason (at most `fields.longTextMaxLength` characters, counter «n / 500»); with no reason the action is disabled, a touched empty field shows «Вкажіть причину — до 500 символів».
- **Answered**: a toast and the card with the new state in words. **Answered by someone else (409)**: an error toast «Бронювання вже змінилося», the dialog closes, the card is read again.
- **Change**: «Готель» is fixed (a lock and «Закріплено», no «Змінити»), then «Гості та дати» and «Номер»; a changed earlier step clears the next. The notice says the state does not change and the customer is notified. Nothing available: says so; a taken room (409): the message and the rooms again; a stay outside the window: the reason at the field, nothing is sent; the window closed (409, BKG-LC-002): «Бронювання вже не можна змінити», the card is read again; saved: a toast and the card with the new values and the same state.
- **New booking**: «Відвідувач» (first name, last name, phone) or «Клієнт» (e-mail); the hotel only for one who serves several; dates, guests, the free room (name and price per night), then the stay's price. Errors at the fields: a malformed name, phone or e-mail, a stay outside the booking window; an e-mail without a customer's account says so at the e-mail; no free room says so; a room taken meanwhile (409) shows the message and the rooms again. Created: a toast and the booking in the list as «Підтверджено»; a customer is notified, a visitor is not.

Texts with a variable and the variable (DEF-DS-06): `guestName`, `stayRange`, `roomName`, `hotelName`, `state`, `nights`, `guests`, `phone`, `priceForStay`, `pricePerNight`, `windowDays`, `maxNights`, `changeWindowHours`, `maxLength`/`length` (the counter), `email` (an e-mail without an account), and the stay summary's `checkIn`, `checkInTime`, `checkOut`.

Prototype limits: a field cannot show a typed value, so a filled form is drawn by its texts (the chosen room's label, the counter); the frontend keeps the values.

## 6. States

`#dialog-confirm`, `#dialog-confirm-busy`, `#dialog-call`, `#dialog-reject` (reason empty), `#dialog-reject-error`, `#dialog-reject-ready`, `#dialog-reject-busy`, `#answered`, `#conflict`, `#dialog-cancel`, `#cancelled`, `#change` (filled, hotel fixed), `#change-step`, `#change-error`, `#change-nothing`, `#change-room`, `#dialog-change`, `#change-taken`, `#change-closed`, `#saved`, `#change-loading`, `#dialog-new-visitor`, `#dialog-new-customer`, `#dialog-new-hotel`, `#dialog-new-room`, `#dialog-new-errors`, `#dialog-new-email`, `#dialog-new-none`, `#dialog-new-taken`, `#dialog-new-busy`, `#created`.

## 7. Components

`ht-confirm-dialog`, `ht-dialog`, `ht-toast`, `ht-text-area`, `ht-booking-grid`, `ht-booking-card` `desk`, `ht-page-head`, `ht-cascade-form` (new slot `back`), `ht-step`, `ht-room-list`, `ht-room-card`, `ht-empty-state`, `ht-error-state`, `ht-preloader`, `ht-alert`, `ht-new-booking-form`, `ht-segmented-field`, `ht-name-fields`, `ht-text-field`, `ht-date-range-field`, `ht-stepper-field`, `ht-select-field`, `ht-stay-summary`, `ht-button`, `ht-link-button`. Added: `ht-new-booking-form`, `ht-segmented-field`.

## 8. Links

«Назад» of the change → `reception.html` (`/reception`); «Змінити» on a card → `#change` (`/reception/bookings/:id/change`); «Скасувати» → `#dialog-cancel`; the dialogs are over `/reception` and have no route of their own.

## 9. Text

«Підтвердити бронювання?», «Попросити зателефонувати?», «Попросити», «Відхилити бронювання?», «Причина відмови», «Відхилити», «Скасувати бронювання?», «Назад», «Скасувати», «Бронювання підтверджено», «Бронювання вже змінилося», «Бронювання скасовано», «Зміна бронювання», «Готель», «Закріплено», «Гості та дати», «Номер», «Нова вартість», «Стан бронювання не зміниться», «Змінити бронювання?», «Бронювання змінено», «Бронювання вже не можна змінити», «Нове бронювання», «Відвідувач», «Клієнт», «Телефон», «Електронна пошта клієнта», «Вільний номер», «Немає вільних номерів», «Створити», «Бронювання створено».
