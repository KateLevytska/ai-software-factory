---
name: factory-defaults
description: Lists the technical decisions the Factory has already made for every product - account and password rules, sign-in and session security, form fields, formats and limits - with the value each layer uses. Use whenever a task touches accounts, sign-in, a form field, a format or a limit, and before asking the product owner anything.
---

# Factory defaults

Checked by: `question-scope`.

These are decided. They are not product settings: never ask the product owner about them, never weaken them, use the value as written. Only the product owner may make a security default stricter, in the project's `domain-mapping.md`. The owner decides business only (see "What the owner decides"). A technical case this catalogue does not cover is not a question either: choose the common standard, write it in the result's `openQuestions` as a proposal for this catalogue (the result has no `notes`), and go on.

Every entry: the value, the layers that apply it, where it was learned, and the words a question about it would use (`question-scope` rejects such a question).

A text an entry quotes ("Show password", a footer line, a button's word) gives its meaning, not its wording: the product shows it in its own UI language (`identity.locale`), in the product's tone — "Show password" is «Показати пароль» in a Ukrainian product.

## Product variables

### DEF-VAR-01 · Where the values live

Every value of this skill has one home, on three levels: the Factory's best practices (`factory/core/defaults/global.yaml`), the domain's defaults (`factory/domains/<domain>/defaults.yaml`) and the product's own choices (`product.variables.yaml` at the root of the product repository: its name, locale, currency, brand colours, fonts, corners, and `overrides.domain` for a domain value it changes). The product changes only domain values, and only at a gate or by a fix the owner agreed. The Factory generates from them, after every merge, the files the code reads — never edit them, never copy a value out of them into code:

| Layer    | Generated file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| frontend | `src/app/core/config/product.config.ts` (`PRODUCT_CONFIG`), `src/app/core/config/locale.config.ts` (`LOCALE_DATA`, the formats of `identity.locale`), the last `@theme` block of `src/styles.css` (brand colours, fonts, `rounded-control`/`-card`/`-badge`, `h-control`, `blur-backdrop`), the `<html lang>` of `src/index.html` and the generated block of its head (`<title>` from `identity.name`, the icon from `brand.favicon`, the fonts' links), `public/brand/product-values.json` (the prototype's product values, locale and fonts) |
| backend  | `src/core/product.config.ts` (`PRODUCT_CONFIG`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| qa       | `support/product.ts` (`PRODUCT_CONFIG`): a test expects the configured value, never a literal                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

A limit, a length, a page size, a currency, the product's name or a colour written as a literal where `PRODUCT_CONFIG` or a theme token has it is a defect, however equal the number. The rules below name a value by its path in `PRODUCT_CONFIG`; DEF-VAR-02 lists the values.

- Layers: analyst, architect, designer, frontend, backend, qa. Source: owner, 23.11.2026 (one source of truth, no hard-coded values).
- Keywords: hard-coded value, magic number, where is the limit, product variable, configuration value

### DEF-VAR-02 · The values

The defaults (`global.yaml` and the domain's `defaults.yaml`). A product's own values (its name, locale, currency, brand) and its overrides of the `domain.` ones (`overrides.domain`) are in its `product.variables.yaml`, not in this table:

<!-- product-variables:start (generated from the defaults; never edit by hand) -->

| `PRODUCT_CONFIG.`                              | Value                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `accounts.email.pattern`                       | `^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$`                                                                        |
| `accounts.email.maxLength`                     | `254`                                                                                                                     |
| `accounts.password.minLength`                  | `8`                                                                                                                       |
| `accounts.password.maxLength`                  | `16`                                                                                                                      |
| `accounts.password.specialCharacters`          | `` ! @ # $ % ^ & * ( ) _ + - = [ ] { } ; ' : " \ \| , . < > / ? ~ ` ``                                                    |
| `accounts.personName.minLength`                | `2`                                                                                                                       |
| `accounts.personName.maxLength`                | `50`                                                                                                                      |
| `accounts.personName.letters`                  | `A-Za-zА-ЯҐЄІЇа-яґєії`                                                                                                    |
| `accounts.personName.separators`               | `'’ -`                                                                                                                    |
| `accounts.confirmationCodeDigits`              | `6`                                                                                                                       |
| `accounts.phonePatterns.uk-UA`                 | `^\+380\d{9}$`                                                                                                            |
| `security.lockout.failedSignIns`               | `5`                                                                                                                       |
| `security.lockout.minutes`                     | `10`                                                                                                                      |
| `security.tokenRefreshBeforeExpirySeconds`     | `300`                                                                                                                     |
| `photos.formats`                               | `image/jpeg, image/png, image/webp`                                                                                       |
| `photos.maxUploadBytes`                        | `2097152`                                                                                                                 |
| `photos.outputFormat`                          | `image/webp`                                                                                                              |
| `photos.targetBytes`                           | `204800`                                                                                                                  |
| `photos.quality.start`                         | `1`                                                                                                                       |
| `photos.quality.floor`                         | `0.75`                                                                                                                    |
| `photos.quality.step`                          | `0.05`                                                                                                                    |
| `photos.maxSidePx`                             | `1920`                                                                                                                    |
| `photos.downscaleStep`                         | `0.85`                                                                                                                    |
| `photos.minScale`                              | `0.1`                                                                                                                     |
| `photos.srcsetWidths.small`                    | `480`                                                                                                                     |
| `photos.srcsetWidths.medium`                   | `960`                                                                                                                     |
| `photos.srcsetWidths.large`                    | `1920`                                                                                                                    |
| `fields.shortTextMaxLength`                    | `255`                                                                                                                     |
| `fields.longTextMaxLength`                     | `500`                                                                                                                     |
| `fields.ratingMin`                             | `1`                                                                                                                       |
| `fields.ratingMax`                             | `5`                                                                                                                       |
| `ui.menu.fullScreenMaxPx`                      | `768`                                                                                                                     |
| `ui.menu.drawerMaxPx`                          | `991`                                                                                                                     |
| `ui.menu.drawerWidthPercent`                   | `50`                                                                                                                      |
| `ui.menu.drawerSeconds`                        | `0.4`                                                                                                                     |
| `ui.menu.overlaySeconds`                       | `0.3`                                                                                                                     |
| `ui.loader.delayMs`                            | `200`                                                                                                                     |
| `ui.loader.minimumMs`                          | `400`                                                                                                                     |
| `ui.calendarMonths`                            | `1`                                                                                                                       |
| `ui.buttonLabelMaxWords`                       | `1`                                                                                                                       |
| `designSystem.controlHeightPx`                 | `44`                                                                                                                      |
| `designSystem.minTapTargetPx`                  | `44`                                                                                                                      |
| `designSystem.radii.control`                   | `0.5rem`                                                                                                                  |
| `designSystem.radii.card`                      | `1rem`                                                                                                                    |
| `designSystem.radii.badge`                     | `9999px`                                                                                                                  |
| `designSystem.hover.lightnessStep`             | `0.08`                                                                                                                    |
| `designSystem.hover.darkestLightness`          | `0.3`                                                                                                                     |
| `brand.corners`                                | `rounded`                                                                                                                 |
| `brand.backdropBlurPx`                         | `0`                                                                                                                       |
| `brand.fieldLabels`                            | `visible`                                                                                                                 |
| `brand.colors.text`                            | `#232323`                                                                                                                 |
| `brand.colors.text-secondary`                  | `#575757`                                                                                                                 |
| `brand.colors.text-tertiary`                   | `#898989`                                                                                                                 |
| `brand.colors.link`                            | `#0e53e9`                                                                                                                 |
| `brand.colors.danger`                          | `#b70b0b`                                                                                                                 |
| `brand.colors.border`                          | `#dadada`                                                                                                                 |
| `brand.colors.primary`                         | `#00ad0c`                                                                                                                 |
| `brand.colors.text-inverse`                    | `#ffffff`                                                                                                                 |
| `brand.colors.background`                      | `#f7f7f7`                                                                                                                 |
| `brand.colors.success`                         | `#00ad0c`                                                                                                                 |
| `brand.colors.warning`                         | `#ffae00`                                                                                                                 |
| `brand.colors.scrim`                           | `#0b0f14`                                                                                                                 |
| `brand.fonts.heading`                          | `Montserrat`                                                                                                              |
| `brand.fonts.body`                             | `Montserrat`                                                                                                              |
| `brand.surfaces.canvas.background`             | `#ffffff`                                                                                                                 |
| `brand.surfaces.header.background`             | `#ffffff`                                                                                                                 |
| `brand.surfaces.footer.background`             | `#ffffff`                                                                                                                 |
| `brand.surfaces.scrim.text`                    | `#ffffff`                                                                                                                 |
| `brand.surfaces.scrim.text-secondary`          | `#c4c9d0`                                                                                                                 |
| `brand.surfaces.scrim.link`                    | `#9cc0ff`                                                                                                                 |
| `brand.surfaces.scrim.danger`                  | `#ff9b9b`                                                                                                                 |
| `brand.surfaces.scrim.border`                  | `#7d848c`                                                                                                                 |
| `brand.logo`                                   | `frontend/public/brand/logo.svg`                                                                                          |
| `brand.favicon`                                | `frontend/public/brand/favicon.svg`                                                                                       |
| `brand.photos.hero-background.file`            | `frontend/public/brand/hero-background.webp`                                                                              |
| `brand.photos.hero-background.focus`           | `right`                                                                                                                   |
| `brand.photos.hero-background.contentSide`     | `left`                                                                                                                    |
| `brand.photos.auth-background.file`            | `frontend/public/brand/auth-background.webp`                                                                              |
| `brand.photos.auth-background.focus`           | `right`                                                                                                                   |
| `brand.photos.auth-background.contentSide`     | `left`                                                                                                                    |
| `brand.photos.profile-background.file`         | `frontend/public/brand/profile-background.webp`                                                                           |
| `brand.photos.profile-background.focus`        | `center`                                                                                                                  |
| `brand.photos.profile-background.contentSide`  | `right`                                                                                                                   |
| `brand.photos.resource-background.file`        | `frontend/public/brand/resource-background.webp`                                                                          |
| `brand.photos.resource-background.focus`       | `center`                                                                                                                  |
| `brand.photos.resource-background.contentSide` | `left`                                                                                                                    |
| `brand.logoSize.width`                         | `180`                                                                                                                     |
| `brand.logoSize.height`                        | `48`                                                                                                                      |
| `performance.initialBundle.warning`            | `500kB`                                                                                                                   |
| `performance.initialBundle.error`              | `1MB`                                                                                                                     |
| `performance.mediaCacheControl`                | `public, max-age=31536000, immutable`                                                                                     |
| `domain.stay.windowDays`                       | `365`                                                                                                                     |
| `domain.stay.maxNights`                        | `30`                                                                                                                      |
| `domain.stay.guestsMin`                        | `1`                                                                                                                       |
| `domain.stay.guestsMax`                        | `15`                                                                                                                      |
| `domain.stay.roomsBuckets`                     | `1, 2, 3+`                                                                                                                |
| `domain.stay.changeWindowHours`                | `2`                                                                                                                       |
| `domain.stay.checkInTime`                      | `14:00`                                                                                                                   |
| `domain.pages.hotels`                          | `10`                                                                                                                      |
| `domain.pages.desk`                            | `12`                                                                                                                      |
| `domain.pages.staff`                           | `10`                                                                                                                      |
| `domain.pages.popularHotels`                   | `4`                                                                                                                       |
| `domain.pages.notifications`                   | `20`                                                                                                                      |
| `domain.resources.unitDescriptionMaxLength`    | `300`                                                                                                                     |
| `domain.desk.defaultPeriod`                    | `none`                                                                                                                    |
| `domain.staff.hotelsPerReceptionist`           | `many`                                                                                                                    |
| `domain.reviews.commentMaxLength`              | `500`                                                                                                                     |
| `domain.roomFeatures`                          | `wifi, breakfast, balcony, air-conditioning, tv, minibar, kettle, safe, bath, shower, sea-view, city-view, mountain-view` |

<!-- product-variables:end -->

- Layers: analyst, architect, designer. Source: generated from `global.yaml` and the domain's `defaults.yaml` (`apps/orchestrator/src/variables/generate.ts --docs`); the frontend, backend and QA read the same values in their generated `PRODUCT_CONFIG` (DEF-VAR-01), so the table does not take their context.
- Keywords: default values, list of limits, value of a default

## What the owner decides

Who uses the product and what each role may do; business rules (prices, currency, what may be changed or cancelled and until when); what is in and out of a release; texts and tone; the brand's logo, favicon, colours and photos (DEF-UI-04). Nothing below.

## Accounts

### DEF-ACC-01 · E-mail format

The format `accounts.email.pattern`, at most `accounts.email.maxLength` characters (values: `PRODUCT_CONFIG`, DEF-VAR-02), on every form that has an e-mail (sign-in included) and on every API operation that takes one (422, field `email`). Domain rule BKG-AUTH-002.

- Layers: frontend, backend, qa. Source: reference QA (`helpers.py`), frontend `Validators.email`, backend `EmailStr`.
- Keywords: e-mail format, email format, format of the e-mail, format of an e-mail, validate the e-mail, valid e-mail, valid email, e-mail validation, email validation, e-mail regex, email regex

### DEF-ACC-02 · Password strength

`accounts.password.minLength`–`accounts.password.maxLength` characters with a lowercase and an uppercase Latin letter, a digit and a special character of DEF-ACC-03. Checked on every password field (sign-in included); the server enforces it wherever a password is set (422, field `password`). Domain rule BKG-AUTH-003.

- Layers: frontend, backend, qa. Source: reference registration, reset and change forms; backend `schemas/auth.py`.
- Keywords: password length, password complexity, password strength, password rules, password policy, how long must a password, how long should a password, characters long, minimum length of the password, weak password

### DEF-ACC-03 · Special characters of a password

One explicit set, the same on every layer: `accounts.password.specialCharacters`.

- Layers: frontend, backend. Source: reference frontend (its backend accepted any non-alphanumeric character; that difference is a defect).
- Keywords: special character, special characters, symbols in the password

### DEF-ACC-04 · Confirm password

Every form that sets a password (registration, reset, change) has a confirm field that must match the new password.

- Layers: frontend, backend, qa. Source: reference `confirmPassword`, `passwordsMatch`.
- Keywords: confirm password, repeat the password, password twice

### DEF-ACC-05 · Change of password

Needs the current password, then a new one (DEF-ACC-02) and its confirmation.

- Layers: frontend, backend, qa. Source: reference `schemas/users.py` (`old_password`).
- Keywords: old password, current password

### DEF-ACC-06 · Person names

First and last name: `accounts.personName.minLength`–`accounts.personName.maxLength` characters of `accounts.personName.letters` and `accounts.personName.separators` (Latin or Cyrillic letters, apostrophe, hyphen and space). Registration asks for both, each a required field with an example name as its hint ("e.g. Jonson", "e.g. Doe" in the product's language).

- Layers: frontend, backend, qa. Source: reference (Latin only, `^[A-Za-z'-]+$`, 2–50), widened to Cyrillic for Ukrainian products.
- Keywords: name format, name length, letters in the name, characters in the name, name on registration

### DEF-ACC-07 · Verification code

Confirming an e-mail, resetting a password and changing an e-mail use a code of exactly `accounts.confirmationCodeDigits` digits sent to that e-mail; a new code can be requested.

- Layers: frontend, backend, qa. Source: reference `VerifyCodeRequest`, `ResendVerificationCodeRequest`.
- Keywords: verification code, confirmation code, confirmation link, how does a customer prove, prove that the e-mail, prove the e-mail

### DEF-ACC-08 · Password reset

Forgot password → code to the e-mail (DEF-ACC-07) → new password with confirmation.

- Layers: frontend, backend, qa. Source: reference `ForgotPassword`, `ResetPassword`.
- Keywords: forgot password, reset password, password reset

### DEF-ACC-09 · Change of e-mail

A code goes to the new e-mail; the e-mail changes only after it is confirmed.

- Layers: frontend, backend, qa. Source: reference `email_change_helpers.py`.
- Keywords: change the e-mail, change e-mail, change email

### DEF-ACC-10 · Phone number

International form of the product's country: the pattern `accounts.phonePatterns.<identity.locale>`. Optional unless the specification makes it required.

- Layers: frontend, backend, qa. Source: Factory default (the reference has no phone).
- Keywords: phone format, phone number format, phone numbers, phone regex, phone digits, +380

### DEF-ACC-11 · Profile photo

A user may add a photo: JPG, PNG or WebP (`PRODUCT_CONFIG.photos.formats`), the type checked by the file's content on the server (422, field `photo`), replacing the previous one; without a photo the initials of the first and last name are shown.

- Layers: frontend, backend, qa. Source: owner's profile reference, 21.11.2026.
- Keywords: photo size, photo format, avatar size, avatar format, image size, image format

### DEF-ACC-12 · Own profile

Every signed-in user — every role — reads and changes their own profile: first and last name (DEF-ACC-06) and phone (DEF-ACC-10) in one save, enabled by the rule of every form's main action (DEF-FLD-10); the e-mail through DEF-ACC-09, the password through DEF-ACC-05, the photo through DEF-ACC-11. The page shows the name with the role in brackets and whether the e-mail is confirmed.

- Layers: frontend, backend, qa. Source: owner, 21.11.2026; `reference-frontend` user profile.
- Keywords: edit profile, profile fields, who can edit the profile

### DEF-IMG-01 · Photos: upload, compression, delivery

Every photo upload (a profile, a hotel, a room, a brand photo): JPG, PNG or WebP; the browser compresses it before sending (`encodePhotoForUpload` of `core/media/`, with `PRODUCT_CONFIG.photos`): WebP, at most `photos.maxSidePx` on the longer side, quality from `photos.quality.start` down to `photos.quality.floor` in steps of `photos.quality.step` until it is at most `photos.targetBytes`, and below the floor fewer pixels (`photos.downscaleStep`, down to `photos.minScale`), never a worse quality. The server accepts at most `photos.maxUploadBytes` (413/422 above), checks the type by content and drops EXIF. Pictures are served with `srcset` of `photos.srcsetWidths` (small, medium, large), `loading="lazy"`, their size set, the main photo of a screen `priority`, and cached for a year (`performance.mediaCacheControl`).

- Layers: frontend, backend, qa. Source: owner's decision, 23.11.2026 (5 MB was too much; best quality that fits).
- Keywords: photo size, image size, upload limit, file size limit, maximum photo size, image compression, compress photos, photo quality, webp, image format

## Sign-in and session

### DEF-SEC-01 · Lockout after failed sign-ins

`security.lockout.failedSignIns` failed sign-ins from one IP address lock sign-in from it for `security.lockout.minutes` minutes: 429 with a message, and the client shows that message. The count belongs to the IP and its window, not to an account: a successful sign-in does not reset it (otherwise anyone with an account of their own resets the lock between guesses), the window does. The window is the last `security.lockout.minutes` minutes; the lock starts at the failed sign-in that reaches the limit and lasts `security.lockout.minutes` minutes from it. The IP is the client's: behind the product's reverse proxy it is read from `X-Forwarded-For` of the proxies the deployment names (`TRUSTED_PROXIES`, the skeleton's `trustProxy`), never from a header any client may set. QA checks the limit and the 429 from outside and resets the counts between tests (`DELETE /test/sign-in-lockouts`); the lock's duration is not reachable from outside (the test clock does not move it), so that clause is `internal`, verified by the backend's own tests.

- Layers: backend, frontend, qa. Source: reference `MAX_LOGIN_ATTEMPTS = 5`, `LOCKOUT_DURATION_SECONDS = 600`.
- Keywords: failed attempts, failed sign-in, login attempts, sign-in attempts, lockout, lock the account, brute force

### DEF-SEC-02 · Wrong credentials

401 with one message that does not say whether the e-mail or the password was wrong, with the number of attempts left.

- Layers: backend, frontend, qa. Source: reference `routers/auth.py`.
- Keywords: wrong password message, wrong credentials, incorrect password message

### DEF-SEC-03 · Session and refresh

An access token and a refresh token; the client refreshes the access token `security.tokenRefreshBeforeExpirySeconds` seconds before it expires and signs out when the refresh fails. The client keeps the session in `localStorage`.

- Layers: backend, frontend, qa. Source: reference `auth-service.ts` (refresh timer, storage).
- Keywords: session length, session timeout, token lifetime, refresh token, stay signed in, where is the token stored, localStorage, cookie

### DEF-SEC-04 · Guards

Each area is open only to its role; a signed-in person does not see the sign-in and registration pages (they go to their area); without a session a protected page leads to sign-in with the return path.

- Layers: frontend, backend, qa. Source: reference `shared/guards` (authorized, non-authorized, per role).
- Keywords: guard, signed-in user opens the sign-in page

### DEF-SEC-05 · CORS and secrets

The API allows only the configured origins (a list from configuration) with credentials, and for them every method and request header the web client uses (PUT, PATCH, DELETE, `authorization`, `content-type`), not just a library's default; secrets come from the environment, and a production API does not start with the token secret of `.env.example` or one shorter than 32 characters, nor with the test routes enabled (the skeleton's `config.ts`); nothing logs a password, a token, a code or a captcha answer; the client never logs errors to the console.

- Layers: backend, frontend. Source: reference `app.py` (origins); its `print` of the captcha text and `console.log` of errors are defects.
- Keywords: cors, allowed origins, logging of passwords

### DEF-SEC-08 · Security headers

Every response of the API says `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and a `Content-Security-Policy` that frames nothing; HSTS in production (the skeleton's `security-headers.ts`, kept as it is). The web client is served with a Content-Security-Policy that runs only its own scripts (`script-src 'self'`, no inline script, `frame-ancestors 'none'`) by the deployment's web server (`deploy/nginx.conf`): the session lives in `localStorage` (DEF-SEC-03), so no script of another origin may run beside it. Its only other origins are the font CDN's (DEF-DS-08): its stylesheets (`style-src`) and its font files (`font-src`).

- Layers: backend, frontend. Source: security audit 25.11.
- Keywords: security headers, content security policy, csp, clickjacking, frame, hsts, nosniff

### DEF-SEC-06 · Password storage

A slow salted hash (scrypt or a stronger one), compared in constant time; never stored or returned in plain text.

- Layers: backend. Source: run-5 (scrypt); the reference delegated it to Cognito.
- Keywords: hash, hashing, store the password, encrypt the password

### DEF-SEC-07 · Captcha on registration

Planned for the next iteration: do not build it yet and do not ask about it.

- Layers: backend, frontend. Source: reference `auth_service.py` (image captcha).
- Keywords: captcha, bot protection, robot

## Form fields

### DEF-FLD-01 · Shared fields

Every field is a shared control (text, e-mail, password, text area): label, field, hint under it, errors after the field is left, a server error at the field. On the Angular stack: `tpl-shared-form-control`.

- Layers: frontend. Source: reference `shared/components/input`.
- Keywords: input component, form field component

### DEF-FLD-02 · Hint under the e-mail

"e.g. username@domain.com" in the product's language, under every e-mail field.

- Layers: frontend. Source: reference `login-form.html`.
- Keywords: e-mail hint, placeholder for the e-mail

### DEF-FLD-03 · Password toggle

A password is masked; a show/hide button appears once the field has a value, named "Show password" / "Hide password" for screen readers, and never submits.

- Layers: frontend. Source: reference `password-toggle.directive.ts`.
- Keywords: show password, hide password, password toggle, toggle the password

### DEF-FLD-04 · Password requirements

Where a password is set, a live list under it: uppercase, lowercase, digit, special character, the length of DEF-ACC-02 — each marked met or not.

- Layers: frontend. Source: reference `input-password.html`.
- Keywords: password requirements, password hint

### DEF-FLD-05 · Password strength meter

On registration a meter of 0–8 points: one for each of lowercase, uppercase, digit, special character, the length of DEF-ACC-02, 12 or more, the maximum length, and none of `123456`, `abcdef`, `qwerty`, `password`, `admin` or three equal characters in a row. Weak ≤ 2, medium 3–6, strong ≥ 7.

- Layers: frontend. Source: reference `password-validation.service.ts`.
- Keywords: strength meter, password meter

### DEF-FLD-06 · Text area

A multi-line comment is a text area without auto-resize, at most `fields.longTextMaxLength` characters with a visible counter; the server checks the same limit.

- Layers: frontend, backend. Source: reference `feedbacks-form.html`, `max_length=500`.
- Keywords: comment length, how long can a comment, text area, textarea

### DEF-FLD-07 · Other text fields

Trimmed; a required one is not blank. A short text (a title, an address, a room number) is at most `fields.shortTextMaxLength` characters, a long one at most `fields.longTextMaxLength`. The server checks the same limits.

- Layers: frontend, backend, qa. Source: Factory default.
- Keywords: max length, maximum length, how many characters, field length

### DEF-FLD-08 · Formats

Date `^\d{4}-\d{2}-\d{2}$`, time `^\d{1,2}:\d{2}$`, ids UUID; a rating is an integer from `fields.ratingMin` to `fields.ratingMax`.

- Layers: frontend, backend, qa. Source: reference `schemas/bookings.py`, `schemas/feedbacks.py`.
- Keywords: date format, time format, id format, uuid

### DEF-FLD-09 · Error texts

One place maps an error kind to its text, naming the field and the reason. A field shows the server's message for it only when the API's messages are in the UI's language; otherwise (an English API under a Ukrainian UI) the client shows its own text for that field and reason, never the server's words.

Every error text says what is wrong and what to do, in the person's words, with the real limit read from the product's variables: «Пароль: {min}–{max} символів, велика й мала латинські літери, цифра і спецсимвол» ({min}–{max} from `accounts.password.minLength`/`accounts.password.maxLength`), «Фото до {limit} МБ — оберіть менше або зменште його» ({limit}: `photos.maxUploadBytes` in megabytes), «Телефон у форматі +380XXXXXXXXX», «Дата виїзду має бути пізніше за дату заїзду». Never only «Невірне значення», «Помилка» or «Фото завелике», never a code, a pattern or a server's raw message (a regular expression is no text for a person). A server's 422 shows under the field it names, with the text the client would give for that reason. An error shows once its field is touched (DEF-FLD-10), under the field, linked to it (`aria-describedby`).

- Layers: frontend, qa. Source: reference `shared/validators/validators.ts`; owner, 30.11.2026: a clear description of every error.
- Keywords: error message text, validation message

### DEF-FLD-10 · Submit button

The main action of a form is enabled only while every field of the form is valid; otherwise it is disabled, in the disabled look of the screen design. A field shows its error under it as soon as it is touched (changed or left), so the person sees why the action is off: a disabled action is never the only feedback. While its request runs the action is busy and disabled, so a second press sends nothing. One rule for every form: sign-in, registration, the profile, the searches, a booking, a dialog's form.

- Layers: frontend, qa. Source: owner, 30.11.2026 (replaces the rule of 23.11.2026: an action that stayed active while the form was invalid).
- Keywords: disable the button, disabled button, submit button

### DEF-FORM-01 · A closed list is chosen, never typed

A value from a closed list — a time zone, a country, a currency, an amenity, a room feature, a role, the staff assigned to a place — is chosen from a list (a select with a search when the list is long, a multiselect for several), never typed as free text; the server still refuses a value outside the list (422 at the field). A time zone is chosen from the zones the server accepts (`Intl.supportedValuesOf('timeZone')` on both sides), searchable, with no zone chosen until the user picks one. QA tests the choice from the list, not only the refusal of an unknown value.

- Layers: analyst, architect, frontend, backend, qa. Source: owner, 23.11.2026; the bug report of the eighth test run: item 20, BUG-17, BUG-25.
- Keywords: free text field for a time zone, dropdown or text input

### DEF-FORM-02 · A place on the map is a Google Maps link

When the product's requirements show a place on a map, the admin pastes the place's Google Maps link (any form Google gives: `google.com/maps/…`, `maps.app.goo.gl/…`), never a latitude and a longitude. The server reads the coordinates from the link when it is saved (a short link is followed once) and keeps both: the link opens on "View on map" in a new tab, the coordinates draw the embedded map. A link it cannot read → 422 at the field, naming what to paste.

- Layers: analyst, architect, frontend, backend, qa. Source: owner, 23.11.2026 and 24.11.2026; the bug report of the eighth test run: BUG-18, BUG-23: the link and its coordinates.
- Keywords: latitude and longitude fields, coordinates input

### DEF-FORM-03 · One save for a record and its photos

An editor of a record has one "Save" at its very end, under every section, its photos included: photos added, reordered or removed wait in the form and are saved with its fields, in one press; leaving with unsaved changes asks first. Several photos are chosen at once (`multiple`): each joins the end in the order chosen, with its own progress and its own error, and a photo that does not fit never stops the others. A form that changes a record opens with the record's current values; it is empty only when a record is created.

- Layers: analyst, frontend, backend, qa. Source: owner, 23.11.2026 and 24.11.2026; the bug report of the eighth test run: BUG-19, BUG-21, BUG-30.
- Keywords: save button position, upload one photo at a time

## Prices

### DEF-PRC-01 · Currency

The currency is the owner's decision: when the product's variables do not name it yet (`identity.currency` in `product.variables.yaml`), the analyst asks it in the specification (a binding answer, never a guess); when they do, that is the answer and the analyst does not ask again. It is the product's variable `identity.currency` (ISO 4217, e.g. `UAH`; `product.variables.yaml`, DEF-VAR-01). The API returns `currency` with every price; the client formats every price with one shared formatter (`Intl.NumberFormat` in `identity.locale`, `style: 'currency'`) and never writes a symbol or a word (₴, грн, EUR) itself; AC say "in the product's currency". QA formats the expected price the same way from `PRODUCT_CONFIG.identity` (`support/product.ts`), never a symbol copied from an AC.

- Layers: analyst, backend, frontend, qa. Source: owner, 22.11.2026.
- Keywords: currency symbol in the code, hard-coded currency, price formatter

## Design system

### DEF-DS-01 · One control: one height, one frame, one button

Every control comes from the shared components (the designer's `components.html`, the stack's shared button and field frame), never from classes written on a control. Every field and every button beside a field is `designSystem.controlHeightPx` high (theme `h-control`; an icon button `size-control`) with one border (the `border` colour, 1 px: focus and an error change its colour, never its width or the height), one inner padding and one icon size. A button has one look per variant — primary (filled), secondary (outlined), danger (outlined in the danger colour), text (an action written as a link) — each with its hover, pressed, focus, disabled and busy states. Every clickable element (a button, a link, `role="button"`, a select, a calendar day, a pager's button) has the pointer cursor (`not-allowed` when disabled), a visible hover and a pressed state. A row of fields aligns their tops (`items-start`): every field's label, frame and value stay on one line whatever its state, and a hint or an error lies under its frame in a line kept for it, so it never moves its field, the row or the row's button, which lines up with the frames.

- Layers: designer, frontend, qa. Source: owner, 23.11.2026; the bug report of the eighth test run: BUG-06, BUG-07, BUG-08, BUG-10, BUG-11, BUG-13.
- Keywords: button height, field height, button styles, hover state, cursor pointer

### DEF-DS-02 · Corners

`brand.corners` is the product's choice on the brand card: `rounded` takes `designSystem.radii` (`rounded-control`, `rounded-card`, `rounded-badge`), `square` makes every corner 0, the round ones (an avatar, a step's number, a badge) included. No template, mockup or PrimeNG preset writes a radius of its own.

- Layers: designer, frontend, qa. Source: owner, 23.11.2026; the bug report of the eighth test run: REQ-37.
- Keywords: rounded corners, border radius

### DEF-DS-03 · A background photo is blurred by the brand's value

The photo under a page's overlay (the shared photo backdrop of the pages, the home banner, the sign-in pages) is blurred by `brand.backdropBlurPx` (theme `blur-backdrop`; the product's choice on the brand card, 0 keeps it sharp), its layer scaled a little past the edges so no light border shows; the content over it never blurs.

- Layers: designer, frontend. Source: owner, 23.11.2026; the bug report of the eighth test run: BUG-24: the hotel product 1 px.
- Keywords: blur the background

### DEF-DS-04 · Labels of the fields

`brand.fieldLabels` is the product's choice. `visible`: every field shows its label over it. `hidden`: no field shows a visible label — the placeholder inside an empty field names it, and the label stays the field's accessible name, read by screen readers only (`sr-only`), so assistive technology and tests still find the field by it. A field with words in it (a name, a city, a category, an e-mail) needs nothing more: its words say what it is. A number never stands alone: a filled numeric field shows its value with its unit or noun in words — «1 гість», «2 номери», «2 200 ₴ за ніч», «25 м²» — through the field's suffix or the stepper's own text, so a bare «1» is never on the screen. Its errors follow DEF-FLD-09.

- Layers: designer, frontend, qa. Source: owner, 23.11.2026; the bug report of the eighth test run: BUG-12: the hotel product `hidden`; owner, 30.11.2026: `hidden` for every field, a number always with its unit.
- Keywords: labels inside the fields, placeholder as label, hidden labels, number with its unit

### DEF-DS-05 · Surfaces, layers and heights

- A surface that lays its own background — a dialog, a popover, a menu, a calendar's panel, a white field, card, chip or pager button on the scrim or on glass — sets its own colours with it (`bg-canvas on-canvas`, glass with `on-glass`), so the page's `on-scrim` never paints its text and icons white on white.
- Dialogs, popovers, menus and the panels of fields render over the page (PrimeNG `appendTo="body"`), and an open panel of a field is always above the page's sections (a state card, glass) and clickable; a popover whose field has an error stays open until it is fixed.
- A routed page fills the height between the header and the footer (its host `flex flex-1 flex-col`), so its photo backdrop reaches the footer on a short page.
- Cards of one row are one height: a card component's host stretches to its cell (`h-full`), its actions at its bottom.
- A brand icon takes the colour of the text beside it (inline SVG with `currentColor`, or a mask), never an `<img>` with a colour of its own.

- Layers: designer, frontend, qa. Source: owner, 23.11.2026; the bug report of the eighth test run: BUG-01, BUG-05, BUG-09, BUG-23, BUG-28, BUG-32, BUG-36; fix queue 1, 3, 5, 7, 9.
- Keywords: white text on white, dialog colours, cards of different height

### DEF-DS-06 · Variables in the mockup's texts

The designer marks every place of a variable in a mockup's text — an e-mail, a name, a date, a price, a count — as `<data value="<field>">sample</data>` (`<data value="email">olena@mail.com</data>`); the sample shows how it reads, `value` names the field it comes from, every other word is copy. When a component's slot holds the value alone, the slot's element is the mark itself (`<data slot="title" value="hotelName">Forest Lodge</data>`), not a `<data>` wrapped in another element; the mark is text, so no check counts it as markup. A variable in an attribute is marked on its element as `data-<attribute>="<field>"` (`<img src="/brand/logo.svg" alt="" data-alt="productName">`): the prototype fills the attribute from the field's value. A product value (`productName`) is filled from `frontend/public/brand/product-values.json`, which the Factory generates from `product.variables.yaml`: the mockups show the product's name as it is now, never the designer's sample. The screen's description lists every text with a variable and the variable it names. The frontend replaces each marked place with the real variable, so the text is a function of it (`Новий код надіслано на ${email}. …`), never the sample copied or the place dropped. The code review and the design review return a screen that shows a sample or drops a marked place; QA asserts such a text with the test's own value (the e-mail it registered), never with the sample.

- Layers: designer, frontend, reviewers, qa. Source: owner, 24.11.2026; run-11 R-29 (F-05: the new-code notice dropped the address).
- Keywords: sample data in a mockup, placeholder in a text, email in the message

### DEF-DS-07 · The mockup is the product's markup

A mockup and every template of `components.html` are the product's markup, not a picture of it. The designer writes them as the product: semantic elements (one `h1`, headings in order, `nav`, `main`, `section`, lists, labels); colours only through the theme's semantic tokens and the surface's `on-<surface>`, never a palette step (`text-neutral-700`) or a colour value; the layout classes for 375 and 1280 px on the elements themselves, rows of fields and buttons aligned by DEF-DS-01; every state as the product shows it; every variable marked (DEF-DS-06); what only presents the prototype (a state's heading, a note for the owner) marked `data-showcase`; every text, icon, border, focus ring and filled control at its contrast on the surface it lies on (text 4.5:1, the rest 3:1) by the pairs of the approved surfaces (`product.variables.yaml` → `brand.surfaces`); every component on a surface the brand lists, the one the brand names for it.

The frontend carries over what the markup says — the `ht-*` tags, the semantic elements (headings, `nav`, `main`, `section`, lists, `button`, `label`, roles) and the classes on the same elements — and builds the Angular around them: components, inputs and outputs, bindings, the control flow between the states, forms and logic by its skills. A component of the library (`data-base="p-select"`) is that library component, its classes given through the preset or `pt`; its inner DOM is the library's, not a copy of the template's. A `native` component's template is its markup with the same elements and classes. It adds, drops or changes no tag, semantic element or class (`data-showcase` parts aside), and builds each component by hand from its template — never a script that turns the templates into components; what it cannot build from the markup is a question to the designer, never markup of its own. The code review and the design review return markup or a class that differs from the approved mockup; a defect that lies in the approved mockup itself (its contrast, a palette step, a missing state) is named as the design's, for the designer, not as the frontend's.

- Layers: designer, frontend, reviewers. Source: owner, 24.11.2026; run-11 R-04, R-08, R-23, R-24, R-25, R-29.
- Keywords: take the mockup's markup, layout classes of the mockup, contrast of a mockup, palette step in a mockup, frontend redraws the design, PrimeNG base of a component, data-base

### DEF-DS-08 · The brand's fonts

`brand.fonts.heading` and `brand.fonts.body` each name a family of the Factory's font list (`factory/core/defaults/fonts.yaml`; skill `brand-design` → Fonts lists them): Google Fonts families with Cyrillic, every one loaded in the list's weights. The designer chooses them, the owner may choose others of the list on the brand card (DEF-UI-04), and the product keeps them in `product.variables.yaml`. The Factory builds every font value from the families: the theme's `--font-heading` and `--font-sans` (the family, then the fallback of its kind), the links that load them from the Google Fonts CDN in the head of `frontend/src/index.html` (a generated block, like `<html lang>`) and the same links in the prototype (`frontend/public/brand/product-values.json`). No file names a font's address, writes a font stack or adds a font `<link>` by hand; a family outside the list is not loaded, and the page keeps the Factory's default font. The production build leaves the links as they are (no font inlining), so a build never needs the network.

- Layers: designer, frontend, qa. Source: owner, 01.12.2026 (the brand's fonts chosen on the brand card from Google Fonts).
- Keywords: choose the font, google fonts, font stack, cyrillic font, font link

## Quality

### DEF-A11Y-01 · Accessibility

Every screen meets WCAG 2.2 AA: text and icons readable on their surface (the designer measures every pair, brand-design → Surfaces), every control reachable and usable by the keyboard with a visible focus, every field with its accessible name, every image with its alt text (empty when it only decorates), motion still under reduced motion, and every target pressed by a finger at least `designSystem.minTapTargetPx` px.

- Layers: designer, frontend, qa. Source: owner, 23.11.2026 (accessibility is a global default).
- Keywords: accessibility, screen reader, keyboard navigation, tap target size

### DEF-PERF-01 · Performance

The first load of the client stays inside `performance.initialBundle` (a warning past `warning`, the build fails past `error`); routes load lazily; photos are served as DEF-IMG-01 says (`srcset` of `photos.srcsetWidths`, lazy, sized) with `performance.mediaCacheControl`.

- Layers: architect, frontend, backend. Source: owner, 23.11.2026 (performance is a global default).
- Keywords: bundle size, page speed, cache headers

## Screens

Every product gets these screens in this look; the analyst gives their tasks the page pattern without asking (`ui.pattern`), and the stack's templates and skills (`fe-ui-patterns`) build them, so the frontend reads them there. Every page pattern and template the Factory adds later is a default in the same way: it gets its entry here when it is added.

The screens below are described in the words of the hotel product, where they were agreed (hotel, room, receptionist). Another product of the same domain names them with its own nouns from its `domain-mapping.md` (resource, unit, location, staff): the pattern and the look stay.

### DEF-UI-01 · Sign-in and registration

Pattern `auth-split`: the logo top left, a small label over the heading, the form in a column on the calm side of a full-screen brand photo dimmed by the overlay colour; no header, no footer, no theme switch. Registration: first and last name, e-mail, password with its live requirements and strength, its confirmation.

- Layers: analyst, architect. Source: reference `login-page`, `registration-page`; owner's approval in the Agent lab, 21.11.2026.
- Keywords: sign-in layout, login layout, registration layout, look of the sign-in page, look of the login page

### DEF-UI-02 · Home page

Pattern `home-showcase`: a banner on the brand photo with a heading whose letters rise one after another, a lead and two actions (the primary one to the product's main task, the other to the full list); then a section of 4 highlighted items as photo cards in a mosaic, with a link to the full list, and its loading, error and empty states. What the cards show is the domain's (booking: BKG-HOME-001).

- Layers: analyst, architect. Source: reference reference-landing `main-page`; owner's approval in the Agent lab, 21.11.2026.
- Keywords: home page layout, start page layout, landing page layout, look of the home page, banner animation

### DEF-UI-03 · Header and footer

Every screen except sign-in and registration sits in the shell: a fixed header with the logo, the menu (the active item highlighted; a role's pages only for that role) and sign-in for a visitor, or for a signed-in user a user icon and — only for a role the product notifies (the recipients of the domain's notification rule; in the hotel product the customer and the receptionist) — a bell with the unread notifications (a badge with their count, a list of them; `tpl-notification-bell`); a role it never notifies (an admin) has no bell, and the app reads no notifications or unread count for it. The user icon's menu opens on hover with a mouse and on a click or a tap (keyboards, touch screens) — a click on the icon while the hover has opened the menu keeps it open, so the first click never closes it —, closes when the pointer and the focus leave it, on a click outside and on Escape, and shows the first and last name, the role, the e-mail, "My profile" and "Sign out"; up to `ui.menu.fullScreenMaxPx` px the menu items hide behind a menu button that opens a full-screen menu. On medium screens (above `ui.menu.fullScreenMaxPx` px and up to `ui.menu.drawerMaxPx` px) the menu items also hide behind the menu button, but the menu is a panel `ui.menu.drawerWidthPercent` % of the width that slides in from the right edge (transform, `ui.menu.drawerSeconds` s ease-in-out) over a dimming overlay that fades in (`ui.menu.overlaySeconds` s); pressing the overlay, the close button or Escape closes it and it slides back out; the focus stays inside and the page does not scroll under it (reference `reference-frontend` header; owner, 23.11.2026). The footer: the logo and "© <year> <product name>. All rights reserved." in the UI's language. The product's name is the approved brand's name. The header and the footer lie on the surfaces the brand names for them (`product.variables.yaml` → `brand.surfaces`: `header`, `footer`), which the brand card shows the owner; the designer's prototype draws them from there.

- Layers: analyst, architect. Source: reference reference-landing and `reference-frontend` headers; owner's approval, 21.11.2026; the medium-screen side panel: owner, 23.11.2026; the user menu on hover and the bell only for the roles that get notifications: owner, 30.11.2026.
- Keywords: header layout, footer layout, mobile menu, hamburger menu, side menu, menu animation, menu on tablets, copyright text, look of the notification bell, look of the notifications list

### DEF-UI-05 · Profile page

Pattern `account-profile`, for every signed-in user: the brand photo of the profile page under the overlay colour; the heading and lead in light text on it; a card at 70 % opacity with the photo (and its "Change"), the name with the role, the e-mail and whether it is confirmed, the personal data form, "Change" in the password row and "Save" (fields and photos opaque). A customer also gets "My bookings": tabs upcoming, past and cancelled and a card per booking (photo, name, place, dates, guests and nights, state, price, "Details" — a dialog with the hotel and the room, the dates and nights, the guests, the state, the price, a rejection's reason and when it was made, and a link to the hotel's page; never the hotel's page itself). Until `domain.stay.changeWindowHours` hours before check-in the customer cancels or changes a booking (BKG-LC-002) in a form whose steps open in turn: location → guests and dates → hotel → room (`tpl-cascade-form`) — empty only when a booking is made, opened filled with the booking's values when it is changed (a change of an early step clears the steps after it); a change sends the booking back to awaiting confirmation. Changing and cancelling ask first (DEF-UI-14; the cancellation's closing button is «Назад»). A completed booking without a review offers "Review": a dialog with the hotel (photo, name, place, score), `fields.ratingMax` stars with "N/max", an apology at 1–2 stars, a comment and "Send" (`tpl-review-dialog`, BKG-REV-001); once sent a toast thanks the guest and "Review left" replaces the action. Phones: one column, the tabs a pill switch, a booking's photo on top.

- Layers: analyst, architect. Source: owner's references, 21.11.2026.
- Keywords: profile layout, look of the profile page, profile page layout, review dialog, feedback dialog, look of the review form

### DEF-UI-06 · Hotel page

Pattern `resource-details`, for every visitor: the brand photo of the hotels' pages under the overlay colour; breadcrumbs (Hotels / the hotel), the name with its stars, the city and country; a gallery — one large photo and two small ones, with 2 photos the second on the upper small place and no third place, with 1 photo or none one place the full width (the default picture only when there is no photo, never beside a photo); every photo opens the viewer at itself, as "Photos · N" does; the viewer keeps the photo inside the screen and lays its small thumbnails over the photo's right edge behind a switch, on a translucent strip; a card "About" with the description and the amenities as icon tiles, beside it a card with the score — the mean of the reviews' stars (`fields.ratingMin`–`fields.ratingMax`) with its words, only when there is one — and the hotel's map (an embedded Google map of its coordinates, taken from the Google Maps link the admin pasted, with "View on map" opening that link in a new tab); the two cards of the row are one height; "Available rooms" — the stay's dates in one range calendar, guests, rooms, category (the fields of the hotels list) and "Find rooms" in one row (a column on phones), filled from the list's search; "Found N rooms" and a card per room (photo, name, category, rooms · guests · m², features, the price per night and for the stay, "Book"). A room's card opens its details in a dialog with every photo, its facts and the real "Book" (BKG-RES-001); a visitor who books gets "Sign-in required" with Sign in, Register and Home, and comes back to the same stay. Cards at 70 % opacity, photos and fields opaque.

- Layers: analyst, architect. Source: owner's references, 22.11.2026.
- Keywords: hotel page layout, look of the hotel page, look of the room cards, look of the room details dialog, look of the score card, rating scale

### DEF-UI-07 · Hotels list

Pattern `resource-catalog`, for every visitor, the menu's "Hotels": the brand photo of the hotels' pages under the overlay colour; a lead and the heading "All hotels"; a search — a city or a hotel, the stay's dates in one range calendar (summary with the nights, Clear, Apply), guests as a stepper and "Find" — in one row on the photo (a white card on phones); "Find" busy (a spinner, disabled) until the answer; "Found N hotels", the sort (popularity, price up, price down) and the filters: price per night (its popover stays open while its range is wrong), amenities and "Reset" — shown only while a filter is chosen, and on an empty result it clears every condition of the search (the place, the dates, the guests, the price, the amenities) (behind one "Filters" button on phones) — no stars filter; a card per hotel in two columns (one on phones): photo, name, stars, city, score when there is one, two amenities as icon and word, "from X / night" and "View", only hotels that can be booked (no card says there are no rooms); an empty result says what to change; which opens the hotel's page with the same dates and guests; numbered pages of `domain.pages.hotels` hotels; everything in the URL (BKG-RES-002).

- Layers: analyst, architect. Source: owner's references and decisions, 22.11.2026; reference `reference-frontend` (`book-table-page`, `dishes-list`).
- Keywords: hotels list layout, catalog page layout, look of the hotels list, search panel, date range picker, pagination

### DEF-UI-08 · Front desk

Pattern `staff-desk`, for staff (the menu's "Bookings", shown to staff only): the brand photo of the personal pages (`profile-background`) under the overlay colour; "Hello, <first and last name> (<role>)"; a filter — the period in one range calendar (nothing chosen at first: every booking until a period is chosen, `domain.desk.defaultPeriod`), the hotel (only for one who serves several, `domain.staff.hotelsPerReceptionist`), the room, the states, a search by a guest's name or phone; "N bookings" (with "for <period>" once one is chosen) and "Create a booking"; a grid of cards of one height per row (one column on phones, two from `md`, three from `xl`) at 70 % opacity: the state on its own line above the content, the hotel (for one who serves several), the period and nights, the room, the guests, "Customer <name>" or "Visitor <name>" with the phone on its own line and its own icon; on phones the card's actions are full width, one under another; on a booking awaiting confirmation "Confirm", with "Reject with a reason" and "Ask to call" in its "⋯" menu; on one waiting for a call "Confirm" and "Reject with a reason"; on a confirmed one or one waiting for a call, while it may change, "Cancel" and "Change" (the customer's cascading form opened filled with the booking's values, the hotel fixed; the change stays confirmed); a confirmed booking is never rejected. A new booking notification refreshes the list; opening one shows its booking. "Create a booking": Visitor or Customer, then the visitor's name and phone or the customer's e-mail, then the hotel (for one who serves several), the room and the dates (BKG-DESK-001).

- Layers: analyst, architect. Source: reference `reference-frontend` `reservations-page` of a waiter; owner's decisions, 22.11.2026.
- Keywords: front desk layout, receptionist page layout, look of the bookings list for staff, look of the booking card for staff

### DEF-UI-09 · Staff

Pattern `staff-admin`, for admins (the menu's "Staff", shown to admins only): "Add" (e-mail, role, the hotel of a receptionist); tabs Staff and Archive; a table with selection, search, sorting, a status filter and pages of `domain.pages.staff` — name, e-mail, role, hotel, date added, status, last sign-in; "Selected N of M", "Clear", Block, Unblock and Archive, each asking first (DEF-UI-14) (BKG-STAFF-001).

- Layers: analyst, architect. Source: reference `reference-frontend` `staff-page`; owner's decisions, 22.11.2026.
- Keywords: staff page layout, look of the staff page, look of the staff table, staff table columns, look of the admin users list, bulk actions on staff

### DEF-UI-10 · Reports

Pattern `report-builder`, for admins (the menu's "Reports", shown to admins only): the hotel (all or one), the report type (staff, hotels), the period (no future dates) and "Build"; the report as a table with "Download" as CSV (PDF and Excel later, generated by the server); when the report is empty — no booking and no action in its period, even when it has a row of zeros for every hotel or receptionist — "No data to show" instead of the table, and "Download" disabled (BKG-RPT-001).

- Layers: analyst, architect. Source: reference `reference-frontend` `reports-page`; owner's decisions, 22.11.2026; the empty report: owner, 30.11.2026.
- Keywords: reports page layout, look of the reports page, look of the report table, report table columns, report export format, download report

### DEF-UI-11 · A missing photo

Every place for a photo of a record — a hotel's cover and gallery, a room, a profile photo, the cards of a list — shows the brand's default picture (`frontend/public/brand/placeholder.svg`, the designer's: the brand mark on a soft neutral background, in the covers' proportions) when the record has no photo or its file does not load; the place keeps its size and its alt text. One shared photo component does it everywhere.

- Layers: designer, frontend, qa. Source: owner, 22.11.2026.
- Keywords: no photo, missing photo, placeholder image, default picture, broken image

### DEF-UI-12 · Loading

A page that reads data before it can show has one loading state: the brand's mark whose parts pulse one after another, centred where the content will be, shown only when loading lasts past a short delay (`ui.loader.delayMs` ms), kept at least `ui.loader.minimumMs` ms and faded out as the content fades in; still (no pulse, no fade) under reduced motion; announced with a status role and a hidden label. A list or a grid of cards shows skeleton cards in its place instead; a button that sends or searches is busy (a spinner, disabled) until the answer. A bare "Loading…" line is not a loading state.

- Layers: designer, frontend, qa. Source: owner, 22.11.2026; reference `reference-frontend` `shared/components/preloader`.
- Keywords: loading state, preloader, spinner, skeleton, busy button, loading indicator

### DEF-UI-13 · The calendar of a stay

The stay's range calendar shows `ui.calendarMonths` month(s) everywhere. Its panel is as wide as its field and never wider than what holds it: in a dialog the field and its calendar take the full width, and a dialog with a calendar is wide enough for one month. The summary ("2 nights · 25 Nov – 27 Nov") has a line of its own and Clear and Apply the line under it, so the panel never changes its width with the text. Only the days that can never be chosen (past, past the booking window) are struck through. After a check-in, a later day (up to `domain.stay.maxNights`) is the check-out and an earlier free day becomes the new check-in; pressing the chosen check-in again clears the choice.

- Layers: designer, frontend, qa. Source: owner, 23.11.2026; the bug report of the eighth test run: BUG-02, BUG-03, BUG-04, BUG-31.
- Keywords: two months calendar, calendar width

### DEF-UI-14 · Texts of buttons and confirmations

A button's text is at most `ui.buttonLabelMaxWords` word(s) («Скасувати», «Зберегти», «Знайти»): what it acts on is said by the heading or the dialog, never by a longer button. Every action that changes or ends something asks first in a confirmation dialog: an admin's Block, Unblock and Archive of staff and Delete of a hotel or a room; a receptionist's Confirm, Ask to call, Reject, Change and Cancel of a booking; a customer's Change and Cancel of a booking. The dialog has two buttons: the confirming one — the action's own word, in the danger look when it destroys — and «Скасувати», which closes it without acting, as its ×, Escape and a click outside do; when the action itself is a cancellation (a booking's «Скасувати»), the closing button says «Назад», so the two never read the same.

- Layers: designer, frontend, qa. Source: owner, 23.11.2026; the bug report of the eighth test run: BUG-35 (one-word buttons); owner, 30.11.2026 (a confirmation before every changing action, with two buttons).
- Keywords: button text, keep booking button, confirmation dialog, cancel button, ask before an action

### DEF-UI-04 · What the owner changes in the look

On the brand's approval card the owner changes only: the logo, the favicon, the colours (the pages' background and the overlay colour laid over photos included), the heading and body fonts (from the Factory's list, DEF-DS-08), the corners, the blur of the background photos and the labels of the fields with an icon (DEF-DS-02…04), the sign-in photo, the banner photo, the profile page's photo, the hotels' pages photo and the photos of the cards (sample photos until real data has its own). Icons, layouts and motion are the defaults above.

A colour the owner picks is measured at once against the designer's surfaces and the palette's scheme: the card says what it breaks and why, offers the nearest colour that fits and asks the owner to change it or keep it knowingly. A kept colour is the owner's decision; the designer adapts the rest of the brand around it and brings the brand back for approval (brand-design → The owner's colours). The designer owns the colours of the screens: what is readable on which surface (brand-design → Surfaces).

- Layers: analyst, architect, designer. Source: owner, 21.11.2026; colour advice and surfaces, 22.11.2026; fonts on the card, 01.12.2026.
- Keywords: change the layout, choose icons, animation speed

## Never a question

### DEF-ASK-01 · Implementation words

A question with these words is about implementation, which the Factory decides: answer it from this catalogue or from the stack's skills.

- Keywords: regex, regular expression, status code, http code, endpoint, database column, data type, json field, validation pattern
