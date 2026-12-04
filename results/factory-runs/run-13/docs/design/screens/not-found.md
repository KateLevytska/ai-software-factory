# Page not found (an unknown address)

Mockup: `frontend/public/mockups/not-found.html` · UC-1, F-01.

## 1. Purpose

Anyone who opens an address the product does not have sees that it was not found and goes home. The main action is «Головна».

## 2. Layout

- **375 px.** The header and the footer of the shell (see `shell`); between them, centred in the height that is left (the page fills it down to the footer): a small label, the heading in `text-title`, a lead, then the button; 16 px side padding, 24 px between the parts.
- **1280 px.** The same column, the heading in `text-display`, the lead at most 36 rem wide.

## 3. Surfaces

The page lies on `page` (`on-page`); the header and the footer on their own surfaces. No colour of its own.

## 4. Main action

«Головна», `ht-link-button` `primary`: the only filled control of the page; it leads home.

## 5. What is shown

In the order of `emphasis`: the heading «Сторінку не знайдено», its lead, «Головна». The small label «Помилка 404» is a fixed text. Left out on purpose: the address that was typed, a search, a list of pages. The page has no variable besides the logo's `productName`.

## 6. States

One: `#not-found`. (A hotel that does not exist has its own message on the hotel's page; this page is for an address that has no page at all.)

## 7. Components

`ht-page` (the shell: `ht-header`, `ht-footer`), `ht-link-button`. Nothing new in this task.

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| «Головна», the logo | `/mockups/home.html` | `/` |
| «Увійти» (header) | `/mockups/login.html` | `/login` |

## 9. Text

Label «Помилка 404»; heading «Сторінку не знайдено»; lead «За цією адресою нічого немає. Перевірте посилання або поверніться на головну сторінку.»; button «Головна».
