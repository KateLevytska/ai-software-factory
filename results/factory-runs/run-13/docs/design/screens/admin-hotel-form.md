# Форма готелю (`admin-hotel-form`)

Mockup: `frontend/public/mockups/admin-hotel-form.html`. Task F-34 (UC-19). Routes `/admin/hotels/new` and `/admin/hotels/:id`, for an admin only. The photos' queue and the question before leaving are reused by `admin-room-form`.

## 1. Purpose

An admin fills a hotel — its place, time zone, map link, amenities, receptionists and photos — and saves it all at once. Main action: «Зберегти», one, at the very end.

## 2. Layout

- 375 px: the heading and lead; four sections one under another (name and place; time and map; amenities and staff; photos), each field full width; the end bar with «Зберегти» above «Назад».
- 1280 px: the column is `max-w-4xl`; the fields of a section in two columns with tops aligned, the description, the map link and the photos across both; the end bar with «Назад» and «Зберегти» on the right.

## 3. Surfaces

The page is `scrim` over `profile-background`; sections and the end bar are `glass` (`on-glass`); fields, the photos' queue, dialog and toasts are `canvas` (`on-canvas`).

## 4. Main action

«Зберегти» (`ht-button` `primary`), the only filled button; disabled while a field is invalid, busy (`aria-busy`) while it sends. «Назад» is `secondary`.

## 5. What is shown

The fields in the order of `emphasis`: name, city, country (a list), stars (a list), description with its counter; time zone (a searchable list, none chosen at first), check-in time (`domain.stay.checkInTime` as the hint), Google Maps link; amenities and receptionists (lists with several values); photos. Field labels are hidden (the brand): the words sit inside an empty field and name it for assistive technology.

Texts with a variable: `hotelName`, `city`, `country`, `stars`, `description`, `timeZone`, `checkInTime`, `mapLink`, `amenities`, `receptionists`, `length` and `maxLength` of the counter; in the toast and dialog `hotelName`. A filled variant shows its value in the field; the frontend puts the real value in the input.

## 6. States

- `#new` — empty fields, no time zone, the empty photos' zone, «Зберегти» disabled.
- `#filled` — the hotel's values; the photos with the first as the main one.
- `#errors` — errors under the fields, in words: the time zone, the map link («Вставте посилання на місце з Google Maps…»), the receptionists, the name (DEF-FLD-09); «Зберегти» disabled.
- `#timezone-open` — the time zone's list: a search over it, none chosen.
- `#photos` — photos chosen together join the end in the order chosen: one ready (main), one with progress, one with its own error («Фото до 2 МБ — оберіть менше або зменште його»); the others are added. Up, down and remove on each.
- `#busy` — «Зберегти» busy and disabled.
- `#saved` — a toast; the hotel's page shows the new cover and values.
- `#dialog-leave` — `ht-confirm-dialog` `danger`: «Вийти без збереження?», «Вийти» and «Залишитись» (staying keeps the values).
- `#loading` — `ht-preloader`; `#not-found` — `ht-empty-state` with «До списку»; `#error` — `ht-error-state` with «Повторити», the values kept.

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-form-section`, `ht-form-actions`, `ht-text-field`, `ht-text-area`, `ht-select-field`, `ht-multiselect-field`, `ht-photos-queue`, `ht-link-button`, `ht-button`, `ht-confirm-dialog`, `ht-toast`, `ht-empty-state`, `ht-error-state`, `ht-preloader`. Added by this task: the `filled` variants of the fields, `ht-select-field` `search-plain`, `ht-photos-queue` `empty`, `ht-form-section`, `ht-form-actions` (→ `components.md`).

## 8. Links

«Назад» → `admin-hotels.html` (`/admin/hotels`); with unsaved changes → `#dialog-leave`; «До списку» → `admin-hotels.html`.

## 9. Text

Новий готель · Змінити готель · Назва й місце · Час і мапа · Зручності й персонал · Фото · Назва готелю · Місто · Країна · Зірки · Опис готелю · Часовий пояс · Час заїзду · Посилання на Google Maps · Зручності · Рецепціоністи · Додати фото · Назад · Зберегти · Готель збережено · Вийти без збереження? · Вийти · Залишитись · Готель не знайдено · До списку · Не вдалося зберегти готель · Повторити.
