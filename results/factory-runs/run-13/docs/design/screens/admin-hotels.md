# Готелі й номери (`admin-hotels`)

Mockup: `frontend/public/mockups/admin-hotels.html`. Task F-33 (UC-19). Route `/admin/hotels`, for an admin only; a customer and a receptionist who open it are led to their own area. The form is `admin-hotel-form`, the rooms `admin-rooms`.

## 1. Purpose

An admin sees the hotels by name and adds, changes, opens the rooms of and deletes one. Main action: «Додати». There is no archive: archiving is for staff only.

## 2. Layout

- 375 px: the heading and lead; the count and «Додати» in a row that wraps; the rows one under another — the photo on top, then the name, the place, the facts, and the actions one under another, full width; the pager.
- 1280 px: the same head; each row is one line — the photo (11 rem) on the left, the name, place and facts in the middle, the three actions on the right; the pager under the rows.

## 3. Surfaces

The page is `scrim` over `profile-background`. Rows are `glass` (`on-glass`); the dialog and toasts are `canvas` (`on-canvas`).

## 4. Main action

«Додати» (`ht-link-button` `primary` with the `plus` icon): the page's only filled button. In a row «Номери» and «Змінити» are `secondary`, «Видалити» is `danger`.

## 5. What is shown

In the order of `emphasis`: the hotels by name (photo, name, city and country, stars, the number of rooms), then the actions of each. Not shown: an archive, a state or a status.

Texts with a variable: `hotelsCount` («24 готелі»), per row `hotelName`, `city`, `country`, `stars` («4 зірки»), `roomsCount` («12 номерів»); in the dialog and toasts `hotelName`. The count and the plurals follow `identity.locale`.

## 6. States

- `#loaded` — the rows by name and the numbered pager (`ht-pager`; the page size is `domain.pages.hotels`).
- `#loading` — three `ht-skeleton-card` `row` in a `role="status"` with a hidden label.
- `#empty` — `ht-empty-state` «Готелів ще немає» with «Додати».
- `#error` — `ht-error-state` with «Повторити».
- `#dialog-delete` — `ht-confirm-dialog` `danger`: «Видалити готель?», «Видалити» and «Скасувати»; its ×, Escape and a click outside delete nothing.
- `#deleted` — a toast «Готель видалено»; the row leaves the list.
- `#refused` — a toast `error` «Готель не видалено»: the hotel has bookings that are not over yet (409); the row stays.

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-link-button`, `ht-button`, `ht-admin-list`, `ht-admin-row`, `ht-photo`, `ht-pager`, `ht-skeleton-card` `row`, `ht-empty-state`, `ht-error-state`, `ht-confirm-dialog`, `ht-toast`. Added by this task: `ht-admin-list`, `ht-admin-row`, `ht-skeleton-card` `row` (→ `components.md`).

## 8. Links

«Додати» → `/mockups/admin-hotel-form.html#new` (`/admin/hotels/new`); «Змінити» → `admin-hotel-form.html#filled` (`/admin/hotels/:id`); «Номери» → `admin-rooms.html` (`/admin/hotels/:id/rooms`); «Видалити» → `#dialog-delete` (opens the question).

## 9. Text

Готелі й номери · Додайте готелі, змінюйте їх і керуйте номерами · Додати · Номери · Змінити · Видалити · Видалити готель? · Скасувати · Готелів ще немає · Не вдалося завантажити готелі · Повторити · Готель видалено · Готель не видалено.
