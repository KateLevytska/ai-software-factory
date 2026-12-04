# Профіль (`profile`)

Mockup: `frontend/public/mockups/profile.html`. Pattern `account-profile` (DEF-UI-05). Tasks F-23 and F-24.

## 1. Purpose

Every signed-in user (customer, receptionist, admin) sees and changes their own photo, first and last name, phone, e-mail and password. Main action: «Зберегти».

## 2. Layout

- 375 px: the heading and lead, then one glass card in one column: the photo with «Змінити» and its hint, the name with the role, the e-mail row, the personal data form (first and last name one under another, phone), the password row, «Зберегти» at the end. The customer's bookings follow below the card (`my-bookings`).
- 1280 px: the same card in two columns — the photo (14 rem) on the left, the rest on the right; first and last name side by side; the phone is `max-w-sm`; «Зберегти» at the right end. Spacing `gap-4`/`gap-6`, section padding `py-10`.

## 3. Surfaces

The page lies on `scrim` over `profile-background` (`ht-photo-backdrop`, `on-scrim`): the heading and lead. The card is `glass` (`on-glass`); its fields, the avatar and the dialogs are `canvas` (`on-canvas`). Toasts are `canvas`.

## 4. Main action

«Зберегти», `ht-button` `primary`, the end of the card; enabled only while every field is valid (DEF-FLD-10), busy while it saves. The buttons of the e-mail and password rows and «Змінити» of the photo are `secondary`. In the dialogs the filled button is «Надіслати» (step 1 of the e-mail) and «Змінити» (the code step, the password).

## 5. What is shown

In order: the photo or the initials; the name with the role in brackets; the e-mail with whether it is confirmed; the personal data; the password row. A receptionist and an admin see no bookings.

Variables: `fullName` (name), `role`, `initials` (avatar), `email` (the e-mail row), `photoLimit` (the photo's size limit in «Фото до 2 МБ — оберіть менше або зменште його»), `newEmail` (the e-mail entered: the code step's hint «Код з 6 цифр надіслано на …», the notice of a new code, the toast «Тепер ви входите з адресою …»). The prototype's fields cannot show typed values; the frontend opens the form with the current values (DEF-FORM-03).

## 6. States

Sections of the mockup: `#loaded` (customer), `#staff` (initials, no bookings), `#field-error` (first name and phone errors, «Зберегти» off, e-mail not confirmed), `#saving` (busy), `#saved` (toast; the header shows the new name), `#photo-error` (too large) and `#photo-error-type` (another type) — the reason at the photo, `#loading` (`ht-preloader`), `#error` (`ht-error-state` with «Повторити»). Dialogs: `#dialog-email` (new e-mail), `#dialog-email-error` (malformed: nothing sent), `#dialog-email-taken` (409), `#dialog-email-code`, `#dialog-email-code-new` (a new code), `#dialog-email-code-wrong`, `#email-changed` (toast); `#dialog-password`, `#dialog-password-wrong` (the current password wrong, 422), `#dialog-password-weak`, `#dialog-password-mismatch`, `#password-changed` (toast). Closing a dialog changes nothing.

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-profile-card`, `ht-avatar`, `ht-account-row`, `ht-badge`, `ht-button`, `ht-name-fields`, `ht-text-field`, `ht-password-field`, `ht-new-password`, `ht-code-step`, `ht-alert`, `ht-dialog`, `ht-toast`, `ht-preloader`, `ht-error-state`. Added by this task: `ht-page-head`, `ht-avatar`, `ht-account-row`, `ht-profile-card`.

## 8. Links

None leaves the screen: the buttons open the dialogs (`#dialog-…`), which the frontend opens in place. Route `/profile`; `/profile` with a booking's id opens its details (`my-bookings`).

## 9. Text

«Мій профіль», «Керуйте особистими даними та бронюваннями», «Особисті дані», «Ім'я», «Прізвище», «Телефон», «Пароль», «Електронна пошта», «Email підтверджено» / «Не підтверджено», «Змінити» (named «Змінити фото», «Змінити електронну пошту», «Змінити пароль»), «Зберегти», «Змінити e-mail», «Нова електронна пошта», «Надіслати», «Введіть код», «Змінити пароль», «Поточний пароль», «Новий пароль», «Скасувати», «Дані збережено», «E-mail змінено», «Пароль змінено».
