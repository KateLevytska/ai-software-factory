---
name: booking-resource-page
description: Applies the resource page rule of the booking domain - a hotel's details, amenities, photos and map link, the search of its free rooms with their price per night and for the stay, and a booking from it - in the contract, the server, the hotel page and the tests. Use when a task builds or verifies a hotel's page, its room offers or a booking from it.
metadata:
  rules: BKG-RES-001
  layers: frontend, backend, qa
---

# A resource's page and its free units

Domain rules: BKG-RES-001, with BKG-INV-001…004 for the search and BKG-LC-001 for the booking. Factory default: DEF-UI-06 (skill `factory-defaults`).

## Contract

- A public `GET /hotels/{id}` → `ResourceDetails`: `id`, `name`, `city`, `country`, `stars` (1–5), `description`, `amenities` (`Amenity[]`), `photos` (`string[]`, in order, the first the cover, may be empty), `mapLink` (the Google Maps link the admin pasted), `latitude`, `longitude` (read from it, DEF-FORM-02), `score` (the mean of the reviews' ratings, `fields.ratingMin`–`fields.ratingMax`, nullable, BKG-REV-001) and `reviewCount` (the reviews with a rating, integer ≥ 0, nullable). Unknown id → 404.
- `Amenity` is a closed enum: `wifi`, `parking`, `breakfast`, `restaurant`, `pool`, `spa`, `gym`, `pets`, `transfer`. `RoomFeature` is a closed enum too: the values of `domain.roomFeatures`. The client words and draws each value; the API never sends display text for them.
- A public `GET /hotels/{id}/room-offers?checkIn=&checkOut=&guests=&rooms=&category=` (dates `YYYY-MM-DD` in the hotel's time zone; `rooms` 1, 2 or 3 meaning "3 and more", optional; `category` optional) → `{ items: RoomOffer[], categories: string[] }`. An invalid period or party size → 422 with the field and the rule id; unknown hotel → 404.
- `RoomOffer`: `roomId`, `name`, `category`, `description` (the room's short description, plain text, 0–`domain.resources.unitDescriptionMaxLength` characters, a string never `null`), `rooms`, `capacity`, `areaM2`, `features` (`RoomFeature[]`), `photos` (`string[]`), `pricePerNight`, `nights`, `totalPrice`, `currency` (ISO 4217; the product's currency is the owner's decision, asked by the analyst).
- Booking an offer is the existing `POST /bookings` with `roomId`, `checkIn`, `checkOut`, `guests` (BKG-LC-001: `REQUESTED`).
- The examples use the product's sample photos (`/samples/cards/card-1.webp` …) so the frontend's mocks show real pictures.

## Server

Free: `capacity ≥ guests` and no active booking (`REQUESTED`, `CONFIRMED`, `NEEDS_CALL`, `IN_PROGRESS`) overlapping `[checkIn, checkOut)`; a stay that checks out on the check-in day does not overlap (BKG-INV-001). `nights` counts dates in the hotel's time zone (BKG-INV-004); `totalPrice = nights × pricePerNight`, never a float sum (money in minor units or decimal). Order: `pricePerNight`, then `name`, then `roomId`. `categories` are the distinct categories of all the hotel's rooms, not only of the free ones, sorted by name.

## Client

The page of pattern `resource-details` (`fe-ui-patterns`):

- The search keeps check-in, check-out and guests in the URL query: the hotels list's View brings them, and the rooms are searched at once; a visitor who signs in to book comes back to the same hotel and stay (`returnUrl`). The fields are the list's (`tpl-date-range-field`, `tpl-search-panel` → SearchField); an invalid stay is explained at the field and never sent (BKG-INV-003).
- Amenities and room features are an icon and a word each, from one map of the enum (`Amenity` → icon and text, `RoomFeature` → icon and text) with the brand's icons (`brand.icons`, one per value): the same on the hotel's page, the room cards, the hotels list and its filter; never one check mark for all of them, never the key.
- An offer card shows the room's short description in at most two lines (`line-clamp-2`), its details dialog in full; an empty one leaves no gap.
- An offer card and its details dialog show the price per night and the price of the stay (always, even for one night; owner's decision, 24.11.2026), both formatted with the offer's `currency` by the shared price formatter (DEF-PRC-01), never recomputed on the client.
- "Book" in the dialog: a visitor → the dialog "Sign-in required" (reference `reference-frontend` table-card) with Sign in and Register, both with `returnUrl` to this hotel and stay, and Home; a customer → `POST /bookings`, then a toast with a link to "My bookings"; 409 (taken meanwhile, BKG-INV-001) → the dialog says the room is no longer free and the offers reload.
- The score card is shown only when `score` is not `null`: the score on the `fields.ratingMin`–`fields.ratingMax` scale with one decimal and a star, and its words — not the number of reviews; under it the hotel's map embedded from `latitude` and `longitude`, and "View on map" opens `mapLink` in a new tab (`rel="noopener"`); the card is as tall as "About".

## QA

The scenarios of BKG-RES-001: only free rooms that hold the party, each offer with its room's description, a check-out day not overlapping, the total = nights × price, the category filter, an unknown hotel → 404; in the browser, the gallery and "Photos · N", the dialog of a room, a visitor's sign-in and return to the same stay, a customer's booking in `REQUESTED`, a room taken meanwhile → the message and new offers.
