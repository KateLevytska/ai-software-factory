# Home page (`/`)

Mockup: `frontend/public/mockups/home.html` · pattern `home-showcase` (DEF-UI-02) · UC-1, F-20.

## 1. Purpose

Every visitor lands here: the banner leads to the search of hotels, and the popular hotels, each with the rooms free tonight, lead to a hotel's page. The main action is «Знайти».

## 2. Layout

- **375 px.** The header (a visitor's: the logo, the menu button, see `shell`); the banner full width (at least 28 rem high, 16 px side padding): the heading in `text-title`, the lead, then the two actions one under the other at the full width; below it, 48 px of space, the section «Популярні готелі» (heading, the link «Усі готелі →» under or beside it), then the cards in one column; the footer. Nothing scrolls sideways.
- **1280 px.** The banner at least 34 rem high, its content in a column of at most 48 rem on the left — the calm side of the photo (`hero-background`: the subject is on the right, `contentSide: left`): the heading in `text-display` over three lines, the lead, the two actions side by side. Below it the section in a column of at most 80 rem: the heading left and «Усі готелі →» right on one line, then the mosaic in 12 columns — 5 | 7, then 7 | 5 — at most four cards. From `sm` to `lg` two columns.
- Spacing: 24 px between a block's parts, 64 px between the states of the prototype (the product shows one).
- The prototype shows the banner once and every state of the section one under the other, each with a label (`data-showcase`).

## 3. Surfaces

The banner lies on the `scrim` surface over the `hero-background` photo, blurred by the brand's blur (`on-scrim`); its actions take the scrim's colours (`primary` is the light one there). The popular section lies on `page` (`on-page`); a hotel's card is a photo under a scrim that darkens toward the text (`on-scrim`), so the name and the line under it read on a light photo and on the default picture. A state's message and the skeleton cards lie on `glass-on-photo-*` / `canvas` as the shared components say. No colour of its own.

## 4. Main action

«Знайти», `ht-link-button` `primary`, in the banner, with the search icon; the only filled control of the page. The second banner action, «Готелі», is `secondary`. The cards' arrows are the card's own link (a small filled square on the photo, the design system's `ht-hotel-card`), not an action of the page.

## 5. What is shown

In the order of `emphasis`: the banner's heading, its lead and its two actions; then the popular hotels — each card's stars, name, city and the rooms free tonight, in words. Left out on purpose: the number of bookings (BKG-HOME-001), a price, a score, a search form on the home page (the banner leads to the search).

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| the hotel's name on a card | `hotelName` |
| the city on a card | `city` |
| the stars' words for assistive technology «4 зірки» | `stars` (the number; the icons repeat it) |
| «5 вільних номерів сьогодні» | `freeRooms` — the count with the plural of `identity.locale`: «1 вільний номер сьогодні», «2–4 вільні номери сьогодні», «5 і більше вільних номерів сьогодні»; none: «Сьогодні вільних номерів немає» |
| the logo's alt text | `productName` |

The banner's heading «Знайдіть готель для відпочинку» and its lead are fixed texts. The heading's letters rise one after another (each `animate-rise-in` with its own delay, 40 ms apart, 80 ms between words); the heading's `aria-label` carries the whole sentence and the letters are hidden from assistive technology; under reduced motion the letters stand still (`motion-reduce:animate-none`).

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#loaded` | Loaded | The mosaic of at most `domain.pages.popularHotels` cards in the order of the API |
| `#no-photo` | A hotel without a photo, and without rooms tonight | The card shows the brand's default picture (`/brand/placeholder.svg`) in the same place, its text readable on it; «Сьогодні вільних номерів немає» |
| `#loading` | Loading | Skeleton cards in the mosaic's places, announced as `role="status"` («Завантажуємо популярні готелі»); the banner is already there |
| `#empty` | Empty | `ht-empty-state`: «Популярних готелів поки немає», what to do, the link «Усі готелі» |
| `#error` | Failed request | `ht-error-state`: «Не вдалося завантажити популярні готелі», «Перевірте з'єднання й повторіть спробу.» and «Повторити» (the page keeps its banner) |

## 7. Components

`ht-page`, `ht-hero-banner`, `ht-link-button`, `ht-popular-hotels`, `ht-hotel-mosaic`, `ht-hotel-card` (`photo`), `ht-stars`, `ht-skeleton-card` (`photo`), `ht-empty-state`, `ht-error-state`, `ht-link`, `ht-icon`, and through the page frame `ht-header`, `ht-footer`, `ht-photo-backdrop`. New in this task: `ht-hero-banner`, `ht-link-button`, `ht-popular-hotels`, `ht-hotel-mosaic`, `ht-stars`, the `photo` variant of `ht-skeleton-card`, and the stars, slots and gradient of the `photo` variant of `ht-hotel-card`.

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| «Знайти» | `#` (the hotels list's mockup does not exist yet) | `/hotels`, the search field focused |
| «Готелі» | `#` | `/hotels` |
| «Усі готелі →», «Усі готелі» (empty) | `#` | `/hotels` |
| a card's arrow | `#` (the hotel page's mockup does not exist yet) | `/hotels/:id` |
| the logo, «Головна» | `/mockups/home.html` | `/` |
| «Увійти» (header) | `/mockups/login.html` | `/login` |

## 9. Text

Heading «Знайдіть готель для відпочинку»; lead «Порівняйте ціни, оберіть вільний номер на свої дати й забронюйте — готель підтвердить бронювання.»; actions «Знайти», «Готелі»; section «Популярні готелі», link «Усі готелі»; cards' arrow «Відкрити готель» (its name for assistive technology). Empty: «Популярних готелів поки немає» — «Скоро тут з'являться готелі, які бронюють найчастіше. А поки перегляньте всі.». Error: «Не вдалося завантажити популярні готелі» — «Перевірте з'єднання й повторіть спробу.», «Повторити».
