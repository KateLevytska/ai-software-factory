# Звіти (`admin-reports`)

Mockup: `frontend/public/mockups/admin-reports.html`. Task F-37 (UC-22). Pattern `report-builder` (DEF-UI-10), route `/admin/reports`, for an admin only; a customer and a receptionist who open it are led to their own area (a guard, not a screen).

## 1. Purpose

An admin builds the staff or the hotels report for a period and saves it as a CSV file made by the client (PDF and Excel come later). Main action: «Побудувати» (the page's only filled button).

## 2. Layout

- 375 px: the heading and lead; the form as a glass card, its fields and «Побудувати» one under another, full width; the report card under it: the title and period, «Завантажити» under them, the table in its own container that scrolls sideways (the page does not).
- 1280 px: the form in one row — type, hotel, period, «Побудувати» — tops aligned with the frames; the report card under it: the title and period left, «Завантажити» right, the whole table.

## 3. Surfaces

The page is `scrim` over `profile-background`. The form and the report card are `glass` (`on-glass`); the table, the «Немає даних» block, fields and the preloader's mark are `canvas` (`on-canvas`).

## 4. Main action

«Побудувати» (`ht-button` `primary`): disabled while a field is invalid (DEF-FLD-10), busy («Будуємо», spinner, disabled) while the request runs. «Завантажити» is `secondary` with the `download` icon, named «Завантажити звіт як CSV» for assistive technology (one visible word, DEF-UI-14).

## 5. What is shown

In the order of `emphasis`: the form (type, hotel, period), the table of the report, the download. The type is a closed choice (Співробітники, Готелі), the hotel «Усі готелі» or one chosen from the list, the period one range calendar with no future days. Staff report columns: Рецепціоніст, Підтверджено, Відхилено, Попросили зателефонувати, Створено. Hotels report: Готель, Бронювання, Ночі, Виторг (the shared price formatter, in `identity.currency`), Середня оцінка (one decimal; «—» when a hotel has no rating in the period). Numbers are aligned to the right.

Texts with a variable and the variable they name: the report's period line `hotelScope` («Усі готелі» or the hotel's name) and `reportPeriod` («01.11.2026 – 30.11.2026»); staff rows `staffName`, `confirmedCount`, `rejectedCount`, `callCount`, `createdCount`; hotels rows `hotelName`, `bookingsCount`, `nightsCount`, `revenue`, `score`.

## 6. States

- `#before` — before the first report: the form, and «Звіт ще не побудовано» in the report's place.
- `#errors` — a missing period («Оберіть період звіту») and a 422 for a period that ends in the future («Період не може закінчуватися пізніше за сьогодні»), each at the period field; «Побудувати» disabled, nothing is sent.
- `#busy` — «Будуємо» busy; `ht-preloader` where the report will be.
- `#staff-report`, `#hotels-report` — the table of each report with its download.
- `#no-data` — «Немає даних» instead of the table, «Завантажити» disabled (also when the API returned rows of zeros).
- `#error` — `ht-error-state` «Не вдалося побудувати звіт» with «Повторити»; the form keeps what was entered.

The file's name and the CSV's cells (a value that starts with `=`, `+`, `-` or `@` is saved as text) are the frontend's. A prototype field cannot hold a typed value, so a form shows each field as drawn (the filled variants) and says so here.

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-report-form`, `ht-report-card`, `ht-report-table`, `ht-select-field`, `ht-date-range-field`, `ht-button`, `ht-empty-state`, `ht-error-state`, `ht-preloader`. Added by this task: `ht-report-form`, `ht-report-card` (default and `empty`), `ht-report-table` (staff and `hotels`), `ht-date-range-field` `empty` (→ `components.md`).

## 8. Links

No link leaves the page. The menu's «Звіти» is `/admin/reports` (the shell's mockup keeps `#`).

## 9. Text

Звіти · Оберіть тип звіту, готель і період, а потім збережіть звіт як CSV · Співробітники · Готелі · Усі готелі · Період звіту · Побудувати · Будуємо · Завантажити · Звіт ще не побудовано · Оберіть період звіту · Період не може закінчуватися пізніше за сьогодні · Звіт про співробітників · Звіт про готелі · Рецепціоніст · Підтверджено · Відхилено · Попросили зателефонувати · Створено · Готель · Бронювання · Ночі · Виторг · Середня оцінка · Немає даних · За цей період немає бронювань і дій. Змініть період або готель. · Не вдалося побудувати звіт · Повторити.
