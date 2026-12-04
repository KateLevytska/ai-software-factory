# Password reset (`/password-reset`)

Mockup: `frontend/public/mockups/password-reset.html` · pattern `auth-split` (DEF-UI-01) · UC-6, F-17.

## 1. Purpose

A user who forgot the password asks for a code by e-mail, then enters it with a new password. Step 1's main action is «Надіслати»; step 2's «Зберегти»; the done state leads to «Увійти».

## 2. Layout

- **375 px.** One column: the logo; the column at the full width. Step 1: label, heading, lead, e-mail, «Надіслати», the link back. Step 2: label, heading, lead, the code cells with «Не отримали лист? Повторити», the new password with its requirements, the confirmation, «Зберегти», the link back.
- **1280 px.** The same column, `max-w-md`, on the right, vertically centred.
- Spacing: 24 px between blocks; 16 px between the form's blocks.

## 3. Surfaces

`scrim` over the `auth-background` photo (`on-scrim`); fields and alerts are white cards (`bg-canvas on-canvas`).

## 4. Main action

Step 1: «Надіслати» (`primary`, full width); step 2: «Зберегти» (`primary`); done: «Увійти» (`primary`, leads to `/login`). Each is disabled until its fields are valid and busy while the request runs. Step 2 has its own action word so the two steps never read the same; the brief's «Надіслати» is the page's first and main one.

## 5. What is shown

The e-mail first; then the code and the new password with its requirements; the way back to sign-in at every step. The answer after step 1 is the same whether an account with the e-mail exists or not: the code field's hint says «Якщо для <e-mail> є обліковий запис, ми надіслали код із 6 цифр», never that the account exists.

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| «Якщо для olena@mail.com є обліковий запис, ми надіслали код із 6 цифр» (hint) | `email` |
| «Якщо для olena@mail.com є обліковий запис, лист із новим кодом уже в дорозі…» (`#code-resent`) | `email` |
| the logo's alt text | `productName` |

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#email` | Step 1, empty | The e-mail; «Надіслати» disabled |
| `#email-error` | Step 1, field error | «Вкажіть e-mail у форматі username@domain.com» under the e-mail; no request |
| `#email-busy` | Step 1, busy | «Надіслати» with a spinner, disabled |
| `#email-failed` | Step 1, failed request | `ht-alert` «Не вдалося надіслати код»; the e-mail is kept |
| `#code` | Step 2 | The code, «Повторити», the new password, its requirements, the confirmation; «Зберегти» disabled |
| `#code-field-errors` | Step 2, weak password | The password's rule under the field, the requirements marked |
| `#password-mismatch` | Step 2, different confirmation | «Паролі не збігаються — введіть той самий пароль» |
| `#code-wrong` | Step 2, wrong or expired code (422) | The reason at the code: «Код невірний або застарілий — запросіть новий» |
| `#code-resent` | Step 2, new code requested | `info` alert «Новий код надіслано»; the earlier code no longer works |
| `#busy` | Step 2, busy | «Зберегти» with a spinner, disabled |
| `#failed` | Step 2, failed request | `ht-alert` «Не вдалося змінити пароль»; the entered data is kept |
| `#done` | Done | `info` alert «Пароль оновлено. Усі попередні сеанси завершено.» and «Увійти» |

## 7. Components

`ht-auth-page`, `ht-auth-form`, `ht-text-field`, `ht-code-step`, `ht-new-password`, `ht-button`, `ht-link`, `ht-alert`. None is new in this screen.

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| «Назад до входу» | `/mockups/login.html` | `/login` |
| «Увійти» (done) | `/mockups/login.html` | `/login` |
| the logo | `/mockups/home.html` | `/` |

Opened from «Забули пароль?» on `/login`.

## 9. Text

Label «Відновлення пароля». Step 1: heading «Забули пароль?», lead «Вкажіть пошту — надішлемо код для відновлення.», «Електронна пошта», «Надіслати». Step 2: heading «Введіть код і пароль», lead «Код дійсний 15 хвилин.», «Новий пароль», «Повторіть пароль», «Зберегти». Done: heading «Пароль змінено», lead «Тепер можна увійти з новим паролем.», «Готово», «Увійти». «Назад до входу». The code's validity and the password limits come from the product's variables.
