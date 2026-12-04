# Форма номера (`admin-room-form`)

Mockup: `frontend/public/mockups/admin-room-form.html`. Task F-35 (UC-20). Routes `/admin/hotels/:id/rooms/new` and `/admin/rooms/:id`, for an admin only. It reuses the photos' queue and the question before leaving of `admin-hotel-form`.

## 1. Purpose

An admin fills a room of a hotel — its facts, price, features and photos — and saves it all at once. Main action: «Зберегти», one, at the very end.

## 2. Layout

- 375 px: the heading with the room and hotel; three sections one under another (the basics; description and features; photos), every field full width; the end bar.
- 1280 px: `max-w-4xl`; the six facts in two columns with tops aligned; the description, the features and the photos across both columns; «Назад» and «Зберегти» on the right of the end bar.

## 3. Surfaces

The page is `scrim` over `profile-background`; sections and the end bar `glass` (`on-glass`); fields, the queue, dialog, toasts `canvas`.

## 4. Main action

«Зберегти» (`ht-button` `primary`): disabled while a field is missing or wrong, busy while it sends. «Назад» is `secondary`.

## 5. What is shown

Name, category (a list), rooms, guests, area and price per night — each number with its unit («1 кімната», «2 гості», «25 м²», «2 200 ₴ за ніч»), never bare —; the short description with a counter to `domain.resources.unitDescriptionMaxLength`; the features from `domain.roomFeatures` chosen in a list and shown in words; the photos.

Texts with a variable: `hotelName`, `roomName`, `category`, `rooms`, `guests`, `area`, `pricePerNight`, `roomDescription`, `features`, `length`, `maxLength`.

## 6. States

`#new` (empty, «Зберегти» disabled); `#filled` (the room's values); `#errors` (name, guests, price, description over its limit — each in words); `#photos` (progress, order, the error of one photo; the others added); `#busy`; `#saved` (a toast; the room is offered on its hotel's page); `#dialog-leave` («Вийти без збереження?» with «Вийти» / «Залишитись»); `#loading`; `#not-found`; `#error` (values kept, «Повторити»).

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-form-section`, `ht-form-actions`, `ht-text-field`, `ht-text-area`, `ht-select-field`, `ht-number-field` (`empty`, `filled`), `ht-multiselect-field`, `ht-photos-queue`, `ht-link-button`, `ht-button`, `ht-confirm-dialog`, `ht-toast`, `ht-empty-state`, `ht-error-state`, `ht-preloader`.

## 8. Links

«Назад» → `admin-rooms.html` (`/admin/hotels/:id/rooms`); with unsaved changes → `#dialog-leave`; «До списку» → `admin-rooms.html`.

## 9. Text

Новий номер · Змінити номер · Основне · Опис і зручності · Фото · Назва номера · Категорія · Кількість кімнат · Скільки гостей · Площа, м² · Ціна за ніч · Короткий опис · Особливості номера · Назад · Зберегти · Номер збережено · Вийти без збереження? · Вийти · Залишитись · Номер не знайдено · До списку · Не вдалося зберегти номер · Повторити.
