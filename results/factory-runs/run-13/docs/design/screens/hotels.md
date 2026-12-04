# Hotels list (`/hotels`)

Mockup: `frontend/public/mockups/hotels.html` · pattern `resource-catalog` (DEF-UI-07) · UC-2, F-19.

## 1. Purpose

Every visitor finds a hotel: searches by a destination, dates and guests, narrows the list by price and amenities, sorts it and opens a hotel's page. The main action is «Знайти».

## 2. Layout

- **375 px.** The shell's header; on the `resource-background` photo: the small lead, the heading «Усі готелі», the search as a white card (destination, dates, guests, «Знайти», one under another, full width); «Знайдено N готелів» and the sort under it; a «Фільтри» button that opens the price, amenities and «Скинути» under it; then the cards in one column (the photo on top, the content under it); the pager; the footer. Nothing scrolls sideways.
- **1280 px.** The same photo, a column of at most 80 rem. The search in one row on the photo (destination and dates twice the width of guests, «Знайти» at the end, tops aligned). Under it the count on the left and the sort (16 rem) on the right; the filters in one row (price, amenities, «Скинути»); the cards in two columns of one height (the photo 15 rem on the left of each card); the pager centred. From `sm` to `xl` the cards are one column, each a row.
- Spacing: 24 px between blocks, 16 px between cards, 64 px between the states of the prototype (the product shows one).

## 3. Surfaces

The page lies on the `scrim` surface over `resource-background` (blurred by the brand's blur, `on-scrim`): the lead, heading, count and «Скинути» are scrim text. The search on phones, the white fields, the popovers and the pager's buttons set `bg-canvas on-canvas` themselves; the hotel cards, the empty and error messages and the skeleton cards are `glass-on-photo-*` (`on-glass`, 70 % canvas). No colour of its own.

## 4. Main action

«Знайти», `ht-button` `primary` with the search icon, in the search; the only filled action. «Переглянути» on a card is a `secondary` `ht-link-button`; «Застосувати», «Очистити», «Скинути» (empty state) and «Повторити» are `secondary`; the filters' «Скинути» is `text`. The pager's current page is filled as a state, not an action.

## 5. What is shown

In the order of `emphasis`: the search (destination, dates, guests); the count with the sort and the filters; the cards. A card shows: the photo (the brand's default picture when the hotel has none), name, stars, city and country, the score with its word and the number of reviews (only when there is one), at most two amenities as icon and word, «від X / ніч» and «Переглянути». Left out on purpose: a stars filter (the owner's decision of 22.11), «no rooms» cards (only hotels that can be booked are listed), the number of bookings.

The destination is chosen from the API's list (a search inside; cities first, then hotels), never typed (DEF-FORM-01). Dates are one range calendar with one month (DEF-UI-13). Guests are a stepper whose value always carries its noun («2 гості», from `domain.stay.guestsMin` to `domain.stay.guestsMax`). The fields' labels are hidden (the brand's choice): their words show inside the empty field.

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| «Знайдено 24 готелі» | `foundHotels` — the total with the plural of `identity.locale` («1 готель», «2–4 готелі», «5 і більше готелів») |
| the hotel's name | `hotelName` |
| «Яремче», «Україна» | `city`, `country` |
| the stars' words «4 зірки» | `stars` |
| the score «4,6», its word «Чудово», «128 відгуків» | `score`, `scoreWord`, `reviewCount` (the count with its plural) |
| «3 200 ₴» | `priceFrom` — by the shared price formatter in `identity.currency` |
| the window and the longest stay in the dates' error | `windowDays` (`domain.stay.windowDays`), `maxNights` (`domain.stay.maxNights`) |
| the dates' summary «3 ночі · 10 гру – 13 гру» | `nights`, `stayRange` |
| the two amenities' words | closed list: each value its own icon and word (the design system's table) |

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#loaded` | Loaded | The count, the sort, the filters, `domain.pages.hotels` cards, the pager; a card without a score and one with the default picture are shown |
| `#loading` | Loading | «Знайти» busy (spinner, disabled); skeleton cards in the cards' places, announced as `role="status"` («Шукаємо готелі») |
| `#empty` | Empty | The search; the count row («Знайдено 0 готелів», `role="status"`, variable `foundHotels`) with the sort; the filter bar, so the conditions the text asks to change are on screen; then `ht-empty-state`: «Готелів не знайдено», what to change, and «Скинути», which clears the destination, dates, guests, price and amenities. The count row is shown in the Empty view as in Loaded |
| `#error` | Failed request | `ht-error-state`: «Не вдалося завантажити готелі», the hint, «Повторити»; the search keeps its values |
| `#dates-error` | Dates outside the booking window or too long | The error under the dates, `aria-invalid`; no request is sent; a 422 of the API shows under its field the same way |
| `#calendar-open` | The calendar open | One month, the summary on its own line, then «Очистити» and «Застосувати»; the panel as wide as the field |
| `#destination-open` | The destination open | The panel with a search, «Міста» then «Готелі» |
| `#filters-open` | The filters open | On phones «Фільтри» (expanded) shows them under it; the amenities' panel with the check marks and each icon |
| `#price-wrong` | A wrong price range | The popover stays open, the trigger and the reason in the danger colour: «Ціна «від» не може бути більшою за «до»»; the prototype's fields cannot show typed values, so both carry one sample |

## 7. Components

`ht-page`, `ht-photo-backdrop`, `ht-search-panel`, `ht-select-field` (`search`), `ht-date-range-field` (`open`), `ht-stepper-field`, `ht-filter-bar` (`open`), `ht-price-filter` (`open`), `ht-popover`, `ht-number-field`, `ht-multiselect-field` (`open`), `ht-hotel-list`, `ht-hotel-card`, `ht-stars`, `ht-score`, `ht-amenity-list`, `ht-link-button`, `ht-button`, `ht-pager`, `ht-skeleton-card`, `ht-empty-state`, `ht-error-state`, `ht-icon`.

New or changed in this task: `ht-price-filter`, `ht-hotel-list`, the `search` variant of `ht-select-field`, `ht-filter-bar` (the «Фільтри» button, slot, `open`), the slots of `ht-search-panel` (`destination`, `dates`, `guests`, `action`; the destination is a select, not a text field), of `ht-hotel-card` (`stars`, `place`, `score`, `amenities`, `price`, `action`; its action is a secondary link), of `ht-score` and of `ht-amenity-list`; the new icon `filter`.

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| a card's «Переглянути» | `#` (the hotel's mockup is D-06) | `/hotels/:id`, with the dates and guests of the search |
| the menu's «Готелі», the home page's «Знайти», «Готелі», «Усі готелі» | `/mockups/hotels.html` | `/hotels` |
| the logo | `/mockups/home.html` | `/` |

Everything chosen — destination, dates, guests, price, amenities, sort and page — is in the URL; opening it again shows the same list.

## 9. Text

Lead «Знайдіть місце для відпочинку»; heading «Усі готелі»; the fields' words «Місто або готель», «Заїзд — виїзд», «2 гості»; «Знайти»; «Знайдено 24 готелі»; the sort «За популярністю» (also «Ціна: від низької», «Ціна: від високої»); «Фільтри», «Ціна за ніч», «Від», «До», «Зручності», «Скинути», «Очистити», «Застосувати»; «від 3 200 ₴ / ніч», «Переглянути»; «Готелів не знайдено», «Не вдалося завантажити готелі», «Повторити».
