# Registration (`/register`)

Mockup: `frontend/public/mockups/register.html` · pattern `auth-split` (DEF-UI-01) · UC-4, F-16.

## 1. Purpose

A visitor becomes a customer: fills in the name, e-mail and password, then confirms the e-mail with a code. The main action is «Зареєструватися»; on the code step «Підтвердити».

## 2. Layout

- **375 px.** One column: the logo; the column at the full width — label, heading, lead; first name and last name one under the other; e-mail; password with its meter and requirements; the confirmation; the full-width action; the link to sign-in.
- **1280 px.** The same column, `max-w-md`, on the right (the calm side of the photo); first and last name side by side (`sm:grid-cols-2`, tops aligned). The code step has the same width and position.
- Spacing: 24 px between blocks; 16 px between the form's blocks; the meter and the requirements 4 px under the password.

## 3. Surfaces

`scrim` over the `auth-background` photo (`on-scrim`); fields and alerts are white cards that set `bg-canvas on-canvas` themselves.

## 4. Main action

«Зареєструватися» (`ht-button` `primary`, full width): disabled until every field is valid, busy while the request runs. On the code step: «Підтвердити» (`primary`), disabled until six digits are entered. «Повторити» is a text button.

## 5. What is shown

Names, e-mail and the password with its requirements and strength; the action; then the code step. No role is asked. The password's strength meter (0–8 points, DEF-FLD-05) appears with the first character; the requirement list (`ht-password-requirements`) marks each requirement met or not as the person types.

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| «Код з 6 цифр надіслано на olena@mail.com» (the code field's hint) | `email` |
| «Лист із новим кодом надіслано на olena@mail.com…» (`#code-resent`) | `email` |
| the logo's alt text | `productName` |

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#empty` | Empty | The form, no meter yet; the action disabled |
| `#field-errors` | Field error | A name outside DEF-ACC-06, a malformed e-mail, a weak password (the missing requirements marked, the meter «Слабкий»); the reason under each touched field |
| `#password-mismatch` | Different confirmation | «Паролі не збігаються — введіть той самий пароль» under the confirmation |
| `#email-taken` | E-mail taken (409) | «Цей e-mail уже зареєстровано — увійдіть або відновіть пароль» at the e-mail |
| `#busy` | Busy | The action with a spinner, disabled |
| `#failed` | Failed request | `ht-alert` «Не вдалося зареєструватися»; the form and its values are kept |
| `#code` | Code step | «Підтвердіть пошту»; six cells; the hint names the e-mail the code went to; «Підтвердити»; «Не отримали лист? Повторити» |
| `#code-wrong` | Wrong or expired code (422) | The reason at the code: «Код невірний або застарілий — запросіть новий» |
| `#code-resent` | New code requested | `info` alert «Новий код надіслано» naming the e-mail; the earlier code no longer works |

The code step's «Підтвердити» is busy like the form's action while the code is checked.

## 7. Components

`ht-auth-page`, `ht-auth-form`, `ht-name-fields`, `ht-text-field`, `ht-new-password` (with `ht-password-field`, `ht-password-strength`, `ht-password-requirements`), `ht-button`, `ht-link`, `ht-alert`, `ht-code-step`. New in this task: `ht-name-fields`, `ht-new-password`, `ht-password-strength`.

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| «Увійти» | `/mockups/login.html` | `/login` |
| the logo | `/mockups/home.html` | `/` |

After the right code the customer is signed in and led to the return path or `/profile`. A signed-in user who opens the page is led to their area.

## 9. Text

Label «Реєстрація»; heading «Створіть обліковий запис»; lead «Бронюйте номери та стежте за своїми бронюваннями.»; fields «Ім'я» (hint «наприклад, Олена»), «Прізвище» (hint «наприклад, Іваненко»), «Електронна пошта», «Пароль», «Повторіть пароль»; «Надійність: Слабкий / Середній / Сильний»; requirements «Велика латинська літера», «Мала латинська літера», «Цифра», «Спецсимвол», «8–16 символів»; «Зареєструватися»; «Уже маєте обліковий запис? Увійти». Code step: label «Реєстрація», heading «Підтвердіть пошту», lead «Введіть код, щоб завершити реєстрацію.», «Підтвердити», «Не отримали лист? Повторити». The limits in the texts come from the product's variables.
