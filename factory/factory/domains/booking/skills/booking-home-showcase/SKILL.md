---
name: booking-home-showcase
description: Applies the start page rule of the booking domain - the popular resources (hotels) as cards with city, stars, photo and the units free tonight, ranked by the bookings of the last 30 days - in the contract, the server, the cards of the home page and the tests. Use when a task builds or verifies the home page or its popular resources.
metadata:
  rules: BKG-HOME-001
  layers: frontend, backend, qa
---

# Popular resources of the start page

Domain rules: BKG-HOME-001. Factory default: DEF-UI-02 (skill `factory-defaults`).

## Contract (as approved in the Agent lab, LAB-08)

- The resource (hotel) has `city` (1–`fields.shortTextMaxLength`, not blank), `stars` (integer 1–5) and `photoUrl` (an absolute http(s) URL or a web-app path starting with `/`, at most 2048, or `null`); the admin's create and update operations take them.
- A public `GET /popular-hotels?limit=` (1–12, default `domain.pages.popularHotels`; another value → 422, field `limit`) answers `{ items: PopularHotel[] }` — a ranking, not a page: no `offset`, no `total`.
- `PopularHotel`: `id`, `name`, `city`, `stars`, `photoUrl` (nullable), `freeRoomsTonight` (integer ≥ 0).
- The example of the response is four hotels whose photos are the sample photos of the product (`/samples/cards/card-1.webp` … `card-4.webp`), so the frontend's mocks show real pictures.

## Server

Rank by the bookings created in `(now − 30 days, now]`, cancelled ones excluded, then by name, then by id. Free tonight: rooms without an active booking (`REQUESTED`, `CONFIRMED`, `NEEDS_CALL`, `IN_PROGRESS`, BKG-LC-001) overlapping `[today, today + 1)` in the hotel's time zone (BKG-INV-004); a stay that checks out today does not overlap (BKG-INV-001).

## Client

The cards of the home page's showcase (`fe-ui-patterns` → home-showcase): stars in the badge with the number in words for screen readers, the city as a chip, the free rooms as a status in words ("Вільних номерів: 5" / "Немає вільних номерів"), the whole card linking to the hotel's page (`/hotels/:id`, pattern `resource-details`, skill `booking-resource-page`). A card without a photo keeps the dark background. The section's link to the full list and the banner's second action open the hotels list (`/hotels`, pattern `resource-catalog`, skill `booking-resource-catalog`).

## QA

The scenarios of BKG-HOME-001: the ranking by recent bookings, a cancelled booking not counted, a room freed by a check-out today, `limit` out of range → 422; in the browser, a card per hotel with its facts and its link.
