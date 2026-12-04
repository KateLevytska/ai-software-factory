# Мої бронювання (`my-bookings`)

Mockup: `frontend/public/mockups/my-bookings.html`. The section of `/profile` below the profile card, for a customer only (pattern `account-profile`). Tasks F-25 and F-27; the cancellation of F-26.

## 1. Purpose

A customer sees their bookings in three tabs, opens the details, cancels a booking and reviews a finished stay. Main action: «Деталі» on each card (`primary`).

## 2. Layout

- 375 px: the heading «Мої бронювання», the tabs as a pill switch, the cards one under another (the photo on top), the pager.
- 1280 px: the tabs as a strip with an edge; each card a row: photo (12 rem), hotel with place, dates, nights and guests, then the state, the price and the actions at the right (a row of buttons from `lg`).

## 3. Surfaces

The heading and tabs lie on `scrim` (`on-scrim`); cards are `glass` (`on-glass`); the pager's buttons, the dialogs and toasts `canvas`.

## 4. Main action

«Деталі» (`ht-link-button` `primary`; the frontend builds a button that opens the dialog). «Змінити» `secondary` leads to `booking-change`; «Скасувати» `danger`; «Відгук» `secondary`. Shown by the API's answer: «Змінити» and «Скасувати» only for a requested, confirmed or needs-call booking before the change window closes; «Відгук» only on a completed booking without a review, then «Відгук залишено».

## 5. What is shown

A card: photo or the default picture, hotel, place, dates, nights, guests, the state in words (badge: «Очікує підтвердження», «Потрібен дзвінок», «Підтверджено», «Триває проживання», «Завершено», «Скасовано», «Відхилено»), the price. The details: hotel, place, room, state, the reason of a rejected booking and when it was rejected, the stay and its price, when the booking was made, the link to the hotel's page. Dates are the hotel's time zone; the details say so.

Variables: `hotelName`, `place`, `stayRange`, `nights`, `guests`, `state`, `price`, `roomName`, `createdAt`, `timeZone`, `rejectedAt`, `rejectionReason`, `changeWindowHours` (the toast of a closed window), `length` and `maxLength` (the comment's counter), `rating`/`ratingMax` (inside the stars), `score` (the review's hotel).

## 6. States

`#upcoming` (four states, pager), `#past` (with «Відгук», with «Відгук залишено»), `#cancelled` (cancelled, rejected), `#empty` and `#empty-cancelled` (the tab says it has no bookings), `#loading` (skeleton cards), `#error` («Повторити»). Dialogs: `#dialog-details`, `#dialog-details-rejected`, `#dialog-details-notfound` (another customer's id, 404), `#dialog-cancel` (the question: «Назад» / «Скасувати»), `#cancelled-toast`, `#cancel-closed` (409, the list is read again). Review: `#dialog-review` (empty: «Надіслати» off), `#dialog-review-low` (1–2 stars: an apology), `#dialog-review-limit` (comment at its limit), `#dialog-review-busy`, `#dialog-review-conflict` (409: the booking is read again), `#dialog-review-failed` (input kept), `#review-sent` (a thanking toast and «Відгук залишено»). Stars alone and a comment alone are sent.

## 7. Components

`ht-tabs` (variants `past`, `cancelled`), `ht-booking-card`, `ht-badge`, `ht-link-button`, `ht-pager`, `ht-empty-state`, `ht-error-state`, `ht-skeleton-card`, `ht-dialog`, `ht-confirm-dialog`, `ht-toast`, `ht-alert`, `ht-rating-field`, `ht-text-area`. Added: `ht-booking-details`, `ht-review-form`, `ht-review-left`; extended: `ht-booking-card`, `ht-tabs`, `ht-rating-field`, `ht-text-area`, `ht-link-button` (see `components.md`).

## 8. Links

«Змінити» → `booking-change.html` (route `/profile/bookings/:id/change`); «Готелі» in an empty tab → `hotels.html` (`/hotels`); «Сторінка готелю» in the details → `hotel.html` (`/hotels/:id`); the other buttons open the dialogs on this page.

## 9. Text

«Мої бронювання», «Майбутні», «Минулі», «Скасовані», «Деталі», «Змінити», «Скасувати», «Відгук», «Відгук залишено», «Закрити», «Назад», «Скасувати бронювання?», «Ваш відгук», «Надіслати», «Дякуємо за відгук», «Бронювання скасовано», «Бронювання не знайдено», «Не вдалося завантажити бронювання», «Повторити».
