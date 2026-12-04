---
name: booking-resource-admin
description: Applies the admin's resources rule of the booking domain - a hotel's and a room's form with closed lists chosen, the time zone from the server's zones, the Google Maps link read into coordinates, the receptionists assigned, several photos at once and one save for the fields and the photos - in the contract, the server, the admin's pages and the tests. Use when a task builds or verifies the admin's hotels or rooms.
metadata:
  rules: BKG-RES-003
  layers: frontend, backend, qa
---

# The admin's hotels and rooms

Domain rules: BKG-RES-003, with BKG-RES-001 (what a hotel and a room hold) and BKG-STAFF-001 (the receptionists). Factory defaults: DEF-FORM-01, DEF-FORM-02, DEF-FORM-03, DEF-IMG-01 (skill `factory-defaults`).

## Contract

- `POST /admin/hotels`, `PUT /admin/hotels/{id}` with `HotelInput`: `name`, `city`, `country`, `stars`, `description`, `amenities` (`Amenity[]`), `timeZone` (an IANA zone the server accepts), `mapLink` (a Google Maps link), `receptionistIds` (`string[]`, active receptionists; may be empty) → the hotel with `latitude` and `longitude` read from the link. An unreadable link → 422 at `mapLink`; an unknown zone → 422 at `timeZone`; an inactive or unknown receptionist → 422 at `receptionistIds`.
- `POST /admin/hotels/{id}/rooms`, `PUT /admin/rooms/{id}` with `RoomInput`: `name`, `category`, `rooms`, `capacity`, `size`, `features` (`RoomFeature[]`, `domain.roomFeatures`), `description`, `pricePerNight` (a decimal string, BE-DATA).
- `DELETE /admin/hotels/{id}`, `DELETE /admin/rooms/{id}` → 204; a hotel or a room with a booking not yet over (`REQUESTED`, `NEEDS_CALL`, `CONFIRMED`, `IN_PROGRESS`) → 409 naming BKG-RES-003. Hotels and rooms are never archived: archiving is for staff (BKG-STAFF-001).
- Photos travel with the save: the form sends the new photos (each compressed in the browser, DEF-IMG-01) and the full order of the kept ones (`photoOrder: string[]`) in one request (`multipart/form-data`), or uploads each new photo to a staging id first and the save names them; either way the record and its photos change together or not at all.
- `GET /time-zones` is not needed: both sides use `Intl.supportedValuesOf('timeZone')`.

## Server

- The link is read once at the save: a long link's `@lat,lng` or `q=lat,lng`, a short link (`maps.app.goo.gl`) followed by one request with a timeout; the coordinates and the link are stored together.
- A save is one transaction: fields, receptionists (`receptionist_hotels`), photos and their order.
- A deleted hotel or room is gone from every list, search and form; the bookings already over keep its name (stored on the booking, or the row kept and hidden), so the owner's bookings, the front desk and the reports still read it.

## Client

- Every closed list is a choice (`p-select` with a filter for the zones; `p-multiselect` for amenities, features and receptionists), never a text field (DEF-FORM-01).
- The photos' section lies inside the form, above its one "Save" at the very end; "Add" (one word, DEF-UI-14) takes several files (`multiple`), each joins the end of the list with its own progress and error; reorder and remove happen in the form and wait for the save; leaving with changes asks first (`canDeactivate`).
- A changed record's form opens with its values; a new one's is empty.
- "Delete" on a hotel and on each room asks first (DEF-UI-14: «Видалити» and «Скасувати»); a 409 says that bookings not yet over keep it.

## QA

The scenarios of BKG-RES-003: a zone chosen from the list (and an unknown one through the API → 422), a Google Maps link saved with its coordinates and the map shown on the hotel's page (an unreadable link → 422), three photos at once with one too large (the others added), the reorder saved by the one Save, the question when leaving with changes, a receptionist assigned in the hotel's form seeing its bookings.
