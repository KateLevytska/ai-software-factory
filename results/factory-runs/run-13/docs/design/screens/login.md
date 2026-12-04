# Sign-in (`/login`)

Mockup: `frontend/public/mockups/login.html` · pattern `auth-split` (DEF-UI-01) · UC-5, F-14.

## 1. Purpose

Every role (customer, receptionist, admin) signs in here with an e-mail and a password; the main action is «Увійти».

## 2. Layout

- **375 px.** One column, 16 px side padding. The logo top left; below it the column (`ht-auth-form`) at the full width: the small label, the heading, the lead, the form (e-mail, password, «Забули пароль?» right-aligned, the full-width «Увійти»), then the two links. Fields and the button are one control height (44 px).
- **1280 px.** The same column, `max-w-md` (28 rem), on the right — the calm side of the photo (`contentSide: right`; the photo's subject stays visible on the left) — vertically centred, 32 px from the edge; the logo top left. No header, no footer, no theme switch.
- Spacing: 24 px between the heading block, the form and the links; 16 px between form blocks.
- The prototype stacks every state's column one under another (a state label, then the column); the product shows one.

## 3. Surfaces

The whole page lies on the `scrim` surface over the `auth-background` photo (`on-scrim`, blurred by the brand's blur). Fields and the alert are white cards that set their own surface (`bg-canvas on-canvas`, `canvas`). No colour of its own.

## 4. Main action

«Увійти», `ht-button` `primary`, full width, under the password row. Disabled until both fields are valid; busy (spinner, disabled) while the request runs. Every other action is a text link.

## 5. What is shown

In the order of `emphasis`: the e-mail and the password; «Увійти»; the links to registration, the password reset and the invitation. Left out on purpose: a role choice (the server decides the role), «remember me» (the session is kept by default), a social sign-in.

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| «Залишилось спроб: 3» (wrong credentials) | `attemptsLeft` |
| «Спробуйте знову через 10 хв.» (lock) | `minutes` |
| `olena@mail.com` in the code field's hint (unconfirmed step) | `email` |
| the logo's alt text | `productName` |

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#empty` | Empty | The form; «Увійти» disabled; each field's hint line is kept |
| `#field-errors` | Field error | The reason under each touched field (e-mail format; password rule), linked to it; «Увійти» disabled; no request is sent |
| `#busy` | Busy | «Увійти» with a spinner, disabled |
| `#wrong-credentials` | Wrong credentials (401) | `ht-alert` over the form: «Невірна пошта або пароль» and the attempts left; it does not say which one was wrong |
| `#locked` | Locked (429) | `ht-alert`: «Вхід тимчасово заблоковано», how many minutes to wait |
| `#failed` | Failed request | `ht-alert`: what happened and that the entered data is kept; the form keeps its values and the action is enabled |
| `#unconfirmed` | Unconfirmed e-mail (403) | The registration's code step: «Підтвердіть пошту», an `info` alert, the code cells with the e-mail the code went to, «Підтвердити» (disabled until six digits), «Повторити» for a new code, «Назад до входу» (`#empty`) |

## 7. Components

`ht-auth-page`, `ht-auth-form`, `ht-text-field`, `ht-password-field`, `ht-button`, `ht-link`, `ht-alert`, `ht-code-step` (with `ht-code-field`, `ht-code-resend`). New in this task: `ht-auth-page`, `ht-auth-form`, `ht-link`, `ht-alert`, `ht-code-step`, `ht-code-resend`.

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| «Забули пароль?» | `/mockups/password-reset.html` | `/password-reset` |
| «Зареєструватися» | `/mockups/register.html` | `/register` |
| «Прийняти» (an invitation) | `/mockups/invitation.html` | `/invitation` |
| the logo | `/mockups/home.html` | `/` |
| «Назад до входу» (unconfirmed step) | `#empty` | the same page |

After a successful sign-in the app leads to `/profile`, `/reception` or `/admin/hotels` by the role, or to the return path.

## 9. Text

Label «Вхід»; heading «З поверненням»; lead «Увійдіть електронною поштою та паролем.»; fields «Електронна пошта» (hint «наприклад, username@domain.com»), «Пароль»; «Забули пароль?»; «Увійти»; «Немає облікового запису? Зареєструватися»; «Отримали запрошення? Прийняти». Errors: «Вкажіть e-mail у форматі username@domain.com»; «Пароль: 8–16 символів, велика й мала латинські літери, цифра і спецсимвол». Alerts: «Невірна пошта або пароль»; «Вхід тимчасово заблоковано. Забагато невдалих спроб…»; «Не вдалося увійти». The 8–16 of the password text comes from the product's limits.
