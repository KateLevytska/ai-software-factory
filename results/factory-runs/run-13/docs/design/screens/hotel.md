# Hotel page (`/hotels/:id`)

Mockup: `frontend/public/mockups/hotel.html` · pattern `resource-details` (DEF-UI-06) · UC-3, F-21. The room's dialog and the booking are `booking.md` (F-22).

## 1. Purpose

Every visitor looks at one hotel — its photos, description, amenities, score and map — and searches its free rooms for a stay. The main action is «Знайти».

## 2. Layout

- **375 px.** The shell's header; on the `resource-background` photo, one column: the way back «Готелі / <hotel>», the name with its stars, the place; the gallery (the large photo on top, the second and the third side by side under it); «Про готель» (description, amenities as tiles, two columns); the card with the score and the map, under it; «Доступні номери»; the search as a white card (dates, guests, rooms, category, «Знайти», one under another); «Знайдено N номерів»; the room cards one under another (the photo on top, the facts, the price and «Забронювати» under it); the footer. Nothing scrolls sideways.
- **1280 px.** A column of at most 80 rem. The gallery is 28 rem high: the large photo on the left (two thirds), two small ones on the right, the second small one with «Усі фото · N». «Про готель» (two thirds) beside the card with the score and the map (one third), both of one height. The search in one row on the photo (dates twice the width of the other fields, «Знайти» at the end, tops aligned). Each room card is a row: the photo (15 rem), the content, the price and the action at the right edge.
- Spacing: 32 px between the blocks of the page, 24 px between «Доступні номери», its search and the result, 16 px between room cards, 64 px between the states of the prototype (the product shows one).

## 3. Surfaces

The page lies on the `scrim` surface over `resource-background` (blurred by the brand's blur, `on-scrim`): the breadcrumbs, the name, the place and «Доступні номери» are scrim text. «Про готель», the score-and-map card, the room cards, the empty and error states are `glass-on-photo-*` (`on-glass`, 70 % canvas). The search on phones, the white fields and the amenity tiles set `bg-canvas on-canvas` themselves. The map's place lies on `page` (`on-page`); the viewer on `scrim`. No colour of its own.

## 4. Main action

«Знайти», `ht-button` `primary` with the search icon, in the search; the only filled action of the page. «Забронювати» on a room card is a `secondary` button (it opens the room's dialog, where the filled «Забронювати» is: `booking.md`); «Мапа» is a `secondary` link; «Повторити» is `secondary`; the not-found state, where there is no search, has «Готелі» as its `primary` link.

## 5. What is shown

In the order of `emphasis`: the name, stars and photos; «Про готель» with the amenities, the score and the map; the search and the free rooms with prices. The photos are one large and two small; with two photos the second is on the upper small place with no third; with one photo or none one place the full width (the default picture only when there is no photo, and then it is not a button); every photo opens the viewer at itself, as «Усі фото · N» does. The viewer keeps the photo inside the screen and lays its thumbnails over the photo's right edge behind «Мініатюри».

The score shows its number with one decimal, its word and the number of reviews, only when there is one (a hotel without reviews passes no `ht-score`, and the card shows only the map). The map is the hotel's embedded Google map, drawn in the mockup as a place with the marker; «Мапа» opens the hotel's Google Maps link in a new tab (its accessible name says so). A room card shows the photo (the default picture when it has none), name, category, rooms · guests · area, its features as icon and word, the price per night and the price of the stay, «Забронювати»; in the order of the API (cheapest first). Left out on purpose: a stars filter, the number of bookings, a price for a stay when no dates are chosen.

The search fields (their labels are hidden — the brand's choice — and show as words inside the empty field): the stay's dates in one range calendar with one month (DEF-UI-13), guests as a stepper whose value carries its noun («2 гості»), rooms as a stepper («1 номер»; the values `domain.stay.roomsBuckets`: 1, 2, 3+) and the category chosen from the categories of the hotel's rooms (DEF-FORM-01). They are filled from the hotels list's search and kept in the URL.

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| the hotel's name (the heading, the last crumb) | `hotelName` |
| «Яремче», «Україна» | `city`, `country` |
| the stars' words «4 зірки» | `stars` |
| the description | `description` |
| the score «4,6», its word «Чудово», «128 відгуків» | `score`, `scoreWord`, `reviewCount` (the count with its plural) |
| «Знайдено 3 номери» | `foundRooms` — the total with the plural of `identity.locale` |
| the room's name | `roomName` |
| the category «Двомісний» | `category` |
| «1 кімната», «2 гості», «22 м²» | `rooms`, `guests`, `area` (each with its noun and the plural) |
| «3 200 ₴» per night | `pricePerNight` — by the shared price formatter in `identity.currency` |
| «9 600 ₴» for the stay | `priceForStay` — the same formatter |
| «3 ночі» | `nights` — the number with its plural |
| the guests' stepper «2 гості», the rooms' stepper «1 номер» | `guests`, `roomsCount` |
| the window and the longest stay in the dates' error | `windowDays` (`domain.stay.windowDays`), `maxNights` (`domain.stay.maxNights`) |
| the viewer's «2 / 8», «Усі фото · 8» | `photoIndex`, `photoCount` |
| the amenities' and features' words | closed lists: each value its own icon and word (the design system's table) |

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#loaded` | Loaded, three photos, with a score | The header, the gallery, «Про готель» and the score-and-map card, the search, the count and the room cards |
| `#two-photos` | Two photos, no score | The second photo on the upper small place, no third; the card has only the map |
| `#one-photo` | One photo, with a score | One place the full width |
| `#no-photos` | No photo, no score | The default picture, one place, not a button |
| `#viewer` | The photo viewer | The pressed photo inside the screen, previous/next, close, «N / M», the thumbnails behind «Мініатюри» |
| `#rooms-loading` | Rooms loading | «Знайти» busy (spinner, disabled); skeleton room cards, announced as `role="status"` («Шукаємо вільні номери») |
| `#rooms-empty` | No free room | `ht-empty-state`: «Вільних номерів немає», and to change the dates, guests or category |
| `#rooms-error` | Failed request | `ht-error-state`: «Не вдалося завантажити номери», the hint, «Повторити»; the search keeps its values |
| `#dates-error` | Dates outside the booking window or too long | The error under the dates, `aria-invalid`; no request is sent; a 422 of the API shows under its field the same way |
| `#rooms-no-dates` | No dates yet | `ht-empty-state`: «Оберіть дати» (the page opened without a search) |
| `#loading` | The page loads | `ht-preloader` where the content will be (after `ui.loader.delayMs`, kept `ui.loader.minimumMs`) |
| `#not-found` | The hotel was not found | `ht-empty-state` «Готель не знайдено» and the `primary` link «Готелі» |

The prototype's fields cannot show typed values, so every search shows the same sample dates and counts. A receptionist and an admin see the same page; the room card's action reads «Докладніше» for them (`booking.md`, `#dialog-room-staff`).

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-hotel-header`, `ht-breadcrumbs`, `ht-stars`, `ht-photo-gallery` (default, `two`, `one`, `none`), `ht-photo-viewer`, `ht-hotel-info`, `ht-card` (`glass`), `ht-score`, `ht-amenity-list` (`tiles`, `features`), `ht-rooms-section`, `ht-search-panel` (`rooms`), `ht-date-range-field`, `ht-stepper-field`, `ht-select-field`, `ht-room-list`, `ht-room-card`, `ht-skeleton-card` (`room`), `ht-empty-state`, `ht-error-state`, `ht-preloader`, `ht-button`, `ht-link-button`, `ht-badge`, `ht-photo`, `ht-icon`.

New or changed in this task: `ht-hotel-header`, `ht-hotel-info`, `ht-rooms-section`, `ht-room-list`, `ht-room-photos`, `ht-room-details`, `ht-stay-summary`, the variant `none` of `ht-photo-gallery`, the variant `room` of `ht-skeleton-card`, the variant `wide` of `ht-dialog`, the slots of `ht-room-card` (`category`, `facts`, `features`, `night`, `stay`, `nights`, `action`; its action is a secondary button), of `ht-search-panel` `rooms` (`dates`, `guests`, `rooms`, `category`, `action`) and of the `features` variant of `ht-amenity-list`.

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| «Готелі» in the crumbs, the not-found state's «Готелі» | `/mockups/hotels.html` | `/hotels` |
| a room card's «Забронювати» | `/mockups/booking.html#dialog-room` | no route: a button that opens the room's dialog over this page (the prototype links the dialog's mockup) |
| «Мапа» | `#` | the hotel's Google Maps link, in a new tab |
| the logo | `/mockups/home.html` | `/` |

The stay's dates, guests, rooms and category are in the URL; opening it again shows the same search.

## 9. Text

«Готелі», «Про готель», «Доступні номери», «Знайдено 3 номери»; the fields' words «Заїзд — виїзд», «2 гості», «1 номер», «Категорія»; «Знайти»; «Усі фото · N», «Мініатюри», «Мапа»; «Забронювати»; «від» is not used: the card gives «3 200 ₴ / ніч» and «9 600 ₴ за 3 ночі»; «Вільних номерів немає», «Оберіть дати», «Не вдалося завантажити номери», «Повторити», «Готель не знайдено», «Шукаємо вільні номери», «Завантажуємо готель».
