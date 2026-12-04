# Співробітники (`admin-staff`)

Mockup: `frontend/public/mockups/admin-staff.html`. Task F-36 (UC-21). Pattern `staff-admin` (DEF-UI-09), route `/admin/staff`, for an admin only; a customer and a receptionist who open it are led to their own area (a guard, not a screen).

## 1. Purpose

An admin adds receptionists and admins by e-mail and blocks, unblocks and archives accounts, one or many. Main action: «Додати» (the page's only filled button).

## 2. Layout

- 375 px: the heading and lead; the count and «Додати» in a row that wraps; the tabs as a pill switch; the search and the status filter one under another; the table inside its own container that scrolls sideways (the page does not); the pager under it. While rows are chosen the selection bar is above the table: the count, then its buttons wrapping.
- 1280 px: the same head; the tabs on one line; the search (wide) and the status filter (16 rem) in one row with tops aligned; the whole table without scrolling; the selection bar in one line, the count left and the buttons right.

## 3. Surfaces

The page is `scrim` over `profile-background`. The tabs and the filter lie on `glass` (`on-glass`); the table and its selection bar are `canvas` (`on-canvas`); fields, dialogs and toasts are `canvas`.

## 4. Main action

«Додати» (`ht-link-button` `primary` with `plus`; in the product a button that opens the dialog). In the selection bar «Скасувати вибір» is `text`, «Заблокувати» and «Розблокувати» `secondary`, «Архівувати» `danger`. In the add dialog «Додати» is the filled action of the dialog (disabled while a field is invalid, DEF-FLD-10) and «Скасувати» is `secondary`.

## 5. What is shown

In the order of `emphasis`: the tabs «Співробітники» and «Архів», then the table with its search, sort and status filter, then the selection and its actions. A row: a checkbox, name, e-mail, role, hotel (`domain.staff.hotelsPerReceptionist` is `one`: one hotel; «—» for an admin), date added, status in words (`ht-badge`: Активний, Запрошений, Заблокований, Архівований) and last sign-in («—» before the first one). An invited account has no name yet: «Ще не вказано». Your own row has «(ви)». Sortable: name, date added, last sign-in (`aria-sort`). The archive has no checkboxes, no selection bar and no actions; its list is searched, without a status filter. The pager is numbered pages of `domain.pages.staff`.

Texts with a variable and the variable they name: the count `staffCount` («12 співробітників»), `archiveCount` («2 акаунти в архіві»); a row `staffName`, `email`, `hotelName`, `createdAt`, `lastSignIn` (dates in `identity.locale`); the selection bar `selectedCount` and `totalCount` («Вибрано 2 з 12»); the questions `selectedCount` (block, archive) and `staffName` (unblock); the toasts `selectedCount`, `staffName` and `email` («Код для входу надіслано на new.staff@mail.com»); the search's typed text `searchText`; the add dialog's typed `email`. The plurals follow `identity.locale`.

## 6. States

- `#staff` — the staff tab, nothing chosen.
- `#selected` — two rows chosen (`aria-selected`, checked boxes), the selection bar above the table.
- `#archive` — the archive tab: no selection, no actions.
- `#loading` — the table's skeleton rows in a `role="status"` with a hidden label.
- `#empty` — «Нікого не знайдено» (with «Скинути» while a search or a filter is set) and «Архів порожній».
- `#error` — `ht-error-state` with «Повторити».
- `#dialog-block`, `#dialog-unblock`, `#dialog-archive` — the question of each action (DEF-UI-14): the action's own word and «Скасувати»; «Архівувати» is the `danger` variant. ×, Escape and a click outside change nothing.
- `#done` — toasts «Акаунти заблоковано» and «Акаунти архівовано»: the statuses change, the selection clears, an archived account is only in the archive.
- `#refused` — `error` toasts with the reason in words when the server answers 409: «Не можна заблокувати себе» and «Це останній активний адміністратор»; nothing changes.
- `#dialog-add` — the add dialog: e-mail and role; «Додати» disabled.
- `#dialog-add-errors` — «Вкажіть e-mail у форматі username@domain.com» for a malformed e-mail (nothing is sent) and «Оберіть готель для рецепціоніста» (the hotel field appears once the role is a receptionist).
- `#dialog-add-exists` — 409: «Для цієї адреси вже є акаунт» at the e-mail field; the entered values stay.
- `#added` — a toast «Запрошення надіслано»; the new account is in the list as «Запрошений».

A prototype field cannot hold a typed value (its input is inside the template), so the error states show the value through the `filled` variant; the frontend binds the real value. The hotel list of the dialog is a closed list chosen from the hotels (DEF-FORM-01); the fields' accessible names are their labels (the prototype's `aria-label` is a sample).

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-link-button`, `ht-button`, `ht-tabs`, `ht-list-filter`, `ht-text-field`, `ht-select-field`, `ht-data-table`, `ht-selection-bar`, `ht-checkbox`, `ht-badge`, `ht-pager`, `ht-empty-state`, `ht-error-state`, `ht-dialog`, `ht-confirm-dialog`, `ht-toast`. Added by this task: `ht-list-filter`, `ht-selection-bar`, variants `selected`, `archive` and `loading` of `ht-data-table` (and its column «Додано»), `ht-tabs` `staff` and `archive`, `ht-checkbox` `checked` (→ `components.md`).

## 8. Links

«Додати» → `#dialog-add` (opens the dialog; route stays `/admin/staff`). The menu's «Співробітники» is `/admin/staff` (the shell's mockup keeps `#`). No other links.

## 9. Text

Співробітники · Додавайте рецепціоністів і адміністраторів та керуйте їхніми акаунтами · Додати · Співробітники · Архів · Пошук за ім'ям або e-mail · Усі статуси · Ім'я · Електронна пошта · Роль · Готель · Додано · Статус · Останній вхід · Рецепціоніст · Адміністратор · Активний · Запрошений · Заблокований · Архівований · Ще не вказано · Вибрано N з M · Скасувати вибір · Заблокувати · Розблокувати · Архівувати · Скасувати · Нікого не знайдено · Скинути · Архів порожній · Не вдалося завантажити співробітників · Повторити · Заблокувати акаунти? · Розблокувати акаунт? · Архівувати акаунти? · Акаунти заблоковано · Акаунти архівовано · Не можна заблокувати себе · Це останній активний адміністратор · Додати співробітника · Електронна пошта · Роль · Готель · Запрошення надіслано.
