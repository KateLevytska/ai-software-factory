# Номери готелю (`admin-rooms`)

Mockup: `frontend/public/mockups/admin-rooms.html`. Task F-35 (UC-20). Route `/admin/hotels/:id/rooms`, for an admin only. The form is `admin-room-form`.

## 1. Purpose

An admin sees the rooms of one hotel with their category, capacity and price, and adds, changes and deletes one. Main action: «Додати». There is no archive.

## 2. Layout

- 375 px: the heading with the hotel's name as the lead; the count, «Готелі» and «Додати» in a wrapping row; the rows one under another, each with the photo on top and the actions full width.
- 1280 px: one line per row — the photo, the name with the category, the facts (guests, area, price per night), «Змінити» and «Видалити» on the right.

## 3. Surfaces

The page is `scrim` over `profile-background`; rows `glass` (`on-glass`); dialog and toasts `canvas`.

## 4. Main action

«Додати» (`ht-link-button` `primary`, `plus` icon). «Готелі» (back to the list), «Змінити» are `secondary`; «Видалити» is `danger`.

## 5. What is shown

The rooms by name: the photo, the name, the category, the guests it takes, the area, the price per night by the shared price formatter (never a symbol written by hand). Texts with a variable: lead `hotelName`; `roomsCount` («3 номери»); per row `roomName`, `category`, `guests` («2 гості»), `area` («25 м²»), `pricePerNight` («2 200 ₴ за ніч»); in the dialog and toasts `roomName`.

## 6. States

`#loaded`; `#loading` (three `row` skeletons); `#empty` («Номерів ще немає» with «Додати»); `#error` («Повторити»); `#dialog-delete` (`ht-confirm-dialog` `danger`, «Видалити» / «Скасувати»; closing deletes nothing); `#deleted` (a toast); `#refused` (a toast `error`: the room has bookings not over yet, 409).

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-link-button`, `ht-button`, `ht-admin-list`, `ht-admin-row`, `ht-photo`, `ht-skeleton-card` `row`, `ht-empty-state`, `ht-error-state`, `ht-confirm-dialog`, `ht-toast`.

## 8. Links

«Готелі» → `admin-hotels.html` (`/admin/hotels`); «Додати» → `admin-room-form.html#new` (`/admin/hotels/:id/rooms/new`); «Змінити» → `admin-room-form.html#filled` (`/admin/rooms/:id`); «Видалити» → `#dialog-delete`.

## 9. Text

Номери · Готелі · Додати · Змінити · Видалити · Видалити номер? · Скасувати · Номерів ще немає · Не вдалося завантажити номери · Повторити · Номер видалено · Номер не видалено.
