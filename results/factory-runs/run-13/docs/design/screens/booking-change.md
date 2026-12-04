# Зміна бронювання (`booking-change`)

Mockup: `frontend/public/mockups/booking-change.html`. Task F-26 (UC-9); the front desk reuses the form with the hotel fixed.

## 1. Purpose

A customer moves a booking to another city, guests and dates, hotel or room; the steps open in turn. Main action: «Змінити».

## 2. Layout

- 375 px: the heading and lead, then one glass card: the steps one under another, below them «Нова вартість», the notice and the buttons (one column, «Змінити» first).
- 1280 px: the steps on the left, «Нова вартість» with the notice and buttons in a 22 rem column on the right behind a rule. Guests and dates in one row, tops aligned.

## 3. Surfaces

The page on `scrim` over `profile-background`; the form is `glass` (`on-glass`); fields, room cards inside it as designed, the dialog and toasts `canvas`.

## 4. Main action

«Змінити», `ht-button` `primary`, enabled only while every step is filled and valid; «Назад» is `secondary` and returns to `my-bookings`. It asks first (`#dialog-confirm`).

## 5. What is shown

The steps: «Місто», «Гості та дати», «Готель», «Номер». A filled step shows its value and «Змінити»; an open one its fields; a closed one says what opens it. A changed earlier step clears the later ones. Each step offers only what the API answers for the steps before it. Then the new price and that the hotel answers again.

Variables: `hotelName`, `stayRange`, `city`, `guests`, `roomName`, `category`, `rooms`, `area`, `pricePerNight`, `priceForStay`, `nights`, `windowDays`, `maxNights`, `changeWindowHours`. Prototype fields cannot show typed values.

## 6. States

`#filled` (opened with the booking's values), `#step-open`, `#cleared` (later steps cleared), `#nothing` (nothing available at a step: says so), `#field-error` (a stay outside the window, too many guests; nothing is sent), `#room` (a room chosen, the new price), `#dialog-confirm` (the question: «Скасувати» / «Змінити»; closing sends nothing), `#taken` (409: the message and the rooms again), `#window-closed` (409 BKG-LC-002: cannot be changed, the booking is read again), `#saved` (toast; the card shows the new values, the price and «Очікує підтвердження»), `#loading`, `#error` (also a booking of another customer, 404).

## 7. Components

`ht-page-head`, `ht-cascade-form`, `ht-step`, `ht-date-range-field`, `ht-stepper-field`, `ht-room-list`, `ht-room-card`, `ht-stay-summary`, `ht-empty-state`, `ht-alert`, `ht-confirm-dialog`, `ht-toast`, `ht-preloader`, `ht-error-state`. Added: `ht-step`, `ht-cascade-form`.

## 8. Links

«Назад» → `my-bookings.html` (`/profile`).

## 9. Text

«Зміна бронювання», «Місто», «Гості та дати», «Готель», «Номер», «Нова вартість», «Готель відповість знову», «Обрати», «Обрано», «Змінити», «Назад», «Змінити бронювання?», «Бронювання змінено».
