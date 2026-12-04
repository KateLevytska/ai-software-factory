# Invitation (`/invitation`)

Mockup: `frontend/public/mockups/invitation.html` · pattern `auth-split` (DEF-UI-01) · UC-21, F-18.

## 1. Purpose

An invited receptionist or admin accepts the invitation: the e-mail and the code from the letter, a first and last name and a password; the main action is «Прийняти».

## 2. Layout

- **375 px.** One column: the logo; the column at the full width — label, heading, lead; the e-mail; the code cells with «Не отримали лист? Повторити»; first and last name one under the other; the password with its requirements; the confirmation; the full-width «Прийняти»; the link back to sign-in.
- **1280 px.** The same column, `max-w-md`, on the right; first and last name side by side, tops aligned.
- Spacing: 24 px between blocks; 16 px between the form's blocks.

## 3. Surfaces

`scrim` over the `auth-background` photo (`on-scrim`); fields and alerts are white cards (`bg-canvas on-canvas`).

## 4. Main action

«Прийняти» (`ht-button` `primary`, full width): disabled until every field is valid, busy while the request runs. «Повторити» is a text button.

## 5. What is shown

In the order of `emphasis`: the e-mail and the code; a new code; the names and the password with its requirements (no strength meter: it belongs to registration); the action. After it the person is signed in and led by the role to `/reception` or `/admin/hotels`.

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| «Лист із новим кодом надіслано на olena@mail.com…» (`#code-resent`) | `email` |
| the logo's alt text | `productName` |

The code field's hint is fixed («Код із листа-запрошення, 6 цифр»): the e-mail is typed in the field above it.

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#empty` | Empty | The form; «Прийняти» disabled |
| `#field-errors` | Field error | The e-mail format, a name outside DEF-ACC-06, a weak password with its requirements marked |
| `#password-mismatch` | Different confirmation | «Паролі не збігаються — введіть той самий пароль» |
| `#code-wrong` | Wrong or expired code (422) | The reason at the code: «Код невірний або застарілий — запросіть новий» |
| `#code-resent` | New code sent | `info` alert «Новий код надіслано» naming the e-mail; the earlier code no longer works |
| `#busy` | Busy | «Прийняти» with a spinner, disabled |
| `#failed` | Failed request | `ht-alert` «Не вдалося прийняти запрошення»; the entered data is kept |

## 7. Components

`ht-auth-page`, `ht-auth-form`, `ht-text-field`, `ht-code-step`, `ht-name-fields`, `ht-new-password`, `ht-button`, `ht-link`, `ht-alert`. None is new in this screen.

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| «Назад до входу» | `/mockups/login.html` | `/login` |
| the logo | `/mockups/home.html` | `/` |

Linked from `/login` («Отримали запрошення? Прийняти»).

## 9. Text

Label «Запрошення»; heading «Прийміть запрошення»; lead «Введіть пошту й код із листа та задайте ім'я й пароль.»; «Електронна пошта»; the code's hint «Код із листа-запрошення, 6 цифр»; «Ім'я», «Прізвище», «Пароль», «Повторіть пароль»; «Прийняти»; «Назад до входу». The limits in the texts come from the product's variables.
