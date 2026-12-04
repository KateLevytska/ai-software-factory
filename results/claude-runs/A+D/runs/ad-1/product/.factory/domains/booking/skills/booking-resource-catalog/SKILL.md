---
name: booking-resource-catalog
description: Applies the catalog rule of the booking domain - the hotels list searched by destination, stay and guests, filtered by price and amenities, sorted by popularity or price, in pages, only hotels that can be booked, each with its price from - in the contract, the server, the list page and the tests. Use when a task builds or verifies the hotels list, its search, filters, sort or pages.
metadata:
  rules: BKG-RES-002
  layers: frontend, backend, qa
---

# The catalog of resources

Domain rules: BKG-RES-002, with BKG-INV-001…004 for the stay, BKG-HOME-001 for popularity and BKG-RES-001 for the amenities. Factory default: DEF-UI-07 (skill `factory-defaults`). Reference: `reference-frontend` (`book-table-page`, `tables-list`, `dishes-list`) and its API (`GET /bookings/tables`, `GET /dishes?sort=`).

## Contract

- A public `GET /destinations` → `{ cities: string[], hotels: { id, name, city }[] }`, sorted by name: what the destination field offers.
- A public `GET /hotels?city=&hotelId=&checkIn=&checkOut=&guests=&priceMin=&priceMax=&amenities=&sort=&page=&size=` → `{ items: HotelListItem[], total, page, size }`.
  - `city` or `hotelId` (not both), `checkIn` and `checkOut` together (BKG-INV-003), `guests` `domain.stay.guestsMin`–`domain.stay.guestsMax`; `amenities` repeats (`amenities=wifi&amenities=parking`); stars are not a filter: the search shows them on each card only; `priceMin ≤ priceMax`, minor units or decimal, never a float.
  - `sort`: `popularity,desc` (default), `popularity,asc`, `price,asc`, `price,desc` — the reference's `field,direction`, as a closed enum.
  - `page` from 0, `size` 1–50 (`domain.pages.hotels` by default). Every invalid value, and a parameter the operation does not name, → 422 with the field; one spelling per parameter.
- `HotelListItem`: `id`, `name`, `city`, `country`, `stars`, `coverPhotoUrl` (nullable), `score` (the mean on the `fields.ratingMin`–`fields.ratingMax` scale, BKG-REV-001) and `reviewCount` (nullable), `amenities` (at most two, `Amenity`), `priceFrom` (never null: an unbookable hotel is not listed), `currency`.
- The examples are four or more hotels with the product's sample photos (`/samples/cards/card-1.webp` …) and `total` larger than a page, so the frontend's mocks show the pager.

## Server

- With a stay and guests: a hotel is listed when one of its rooms has `capacity ≥ guests` and no active booking overlapping the stay (BKG-INV-001, BKG-INV-002); `priceFrom` is the lowest `pricePerNight` of those rooms. Without a stay: a hotel is listed when one of its rooms holds the guests (any room without `guests`), `priceFrom` the lowest of those rooms. A hotel with no such room is never listed, with or without a stay: one `EXISTS` on its rooms in the same query, never a card that says there are no rooms.
- Popularity is BKG-HOME-001's count (bookings of the last 30 days, cancelled ones excluded); ties by name, then id. The price filter applies to `priceFrom`.
- One query with the filters, the order and `LIMIT/OFFSET`, and one `COUNT` with the same filters; never filter or page in memory.

## Client

- The search (`tpl-search-panel`, `tpl-date-range-field`), the filters, the sort and the page live in the URL query; the page reads them on load. A new search or filter goes back to page 0.
- "Found N hotels" with the Ukrainian plural (1 готель, 2–4 готелі, 5+ готелів; `Intl.PluralRules('uk')`).
- Before a search the list shows every hotel, most popular first (reference: "the most popular" before a search).
- A card's link and View open `/hotels/:id` with `checkIn`, `checkOut` and `guests` in the query, so the hotel's page searches its rooms at once (BKG-RES-001).
- Prices from the API, formatted with `currency` (`Intl.NumberFormat`).
- Amenities as an icon and a word each, from one map `Amenity` → icon and text (`fe-api-models`), the same on the card, in the filter and on the hotel's page; never a check mark for all of them, never the key.
- Stars on the card only, as star icons with the number in words for screen readers; the search and its filters have no stars.
- Search is busy from the press until the answer: a spinner on the button, the button disabled, the list's skeleton cards in its place (DEF-UI-12); a second press never sends a second request.
- Empty: an illustration and what to change (dates, guests, filters), as in the reference, shown whenever the answer has no items — a test that answers an empty page sees it; failed: retry.

## QA

The scenarios of BKG-RES-002: pages and the total, a city and a stay leaving only hotels with a free room for the party, the price from of the cheapest such room, a hotel with no rooms (or none for the party) never listed without a stay either, amenities, each sort with its ties, 422 for a bad `size`, `sort`, price range and an unknown parameter (`stars` included); in the browser, the search in the URL surviving a reload, the plural of the count, the busy Search button while the answer is pending, the empty result's message, Reset filters (shown only while a filter is chosen; on an empty result it clears the place, the dates, the guests, the price and the amenities, and hotels show again), the price popover staying open while its range is wrong, the pager with the current page's number readable, View keeping the stay on the hotel's page, the filters' drawer on a phone.
