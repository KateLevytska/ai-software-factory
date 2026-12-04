# Domain mapping — `hotel-booking` → `booking` v0.1.0

Project-layer (C_local) mapping of the generic domain terms to the hotel product. Rules stay as written in the domain package; only the words change here. Every value (a limit, a page size, the currency) is named by its variable's path: its one home is `factory/domains/booking/defaults.yaml`, `factory/core/defaults/global.yaml` or the product's `product.variables.yaml` (`PRODUCT_CONFIG` in every layer; skill `factory-defaults` → DEF-VAR-01/02), never a number written here.

| Domain term   | Hotel product                                                        |
| ------------- | -------------------------------------------------------------------- |
| Resource      | Room                                                                 |
| Resource type | Room type (single, double, suite)                                    |
| Unit          | Night                                                                |
| Period        | Stay `[checkIn, checkOut)` — dates; checkout date is exclusive       |
| Party size    | Number of guests                                                     |
| Owner         | Customer                                                             |
| Staff         | Receptionist (how many hotels: `domain.staff.hotelsPerReceptionist`) |
| Location      | Hotel, with its own time zone                                        |
| Review        | Review of the stay                                                   |

## Settings for the rules

| Rule                  | Hotel setting                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BKG-INV-003 lead time | check-in date ≥ today (hotel time zone)                                                                                                                                                                            |
| BKG-INV-003 window    | check-in ≤ today + `domain.stay.windowDays` days; stay ≤ `domain.stay.maxNights` nights                                                                                                                            |
| BKG-LC-001 states     | `REQUESTED` (not confirmed) → `CONFIRMED` by the receptionist, or `NEEDS_CALL` / `REJECTED` (with a reason); `IN_PROGRESS` at check-in → `COMPLETED` at check-out; `CANCELLED` by the customer or the receptionist |
| BKG-LC-002 window     | change and cancel until `domain.stay.changeWindowHours` hours before check-in; check-in time is the hotel's `checkInTime` (hotel time, `domain.stay.checkInTime` by default, set by the admin with the hotel)      |
| BKG-RES-001 page      | the hotel's page `/hotels/:id`; rooms in a unit `domain.stay.roomsBuckets`; categories from the hotel's rooms                                                                                                      |
| BKG-RES-002 list      | the hotels list `/hotels`, `domain.pages.hotels` a page; destinations — cities, then hotels; guests `domain.stay.guestsMin`–`domain.stay.guestsMax`                                                                |
| BKG-REV-001 review    | after check-out, once, not editable; stars `fields.ratingMin`–`fields.ratingMax` and a comment ≤ `domain.reviews.commentMaxLength`, both optional; score = their mean on the same scale, one decimal               |
| BKG-EVT-001 events    | an outbox table and a worker in the backend process; no message broker                                                                                                                                             |
| BKG-NTF-001 notify    | in the app (the bell, `domain.pages.notifications` a page) and by e-mail; e-mail through the stub mailer until a mail service is connected                                                                         |
| BKG-AUTH-001 roles    | CUSTOMER owns; RECEPTIONIST acts within their hotels; ADMIN any                                                                                                                                                    |
| BKG-DESK-001 desk     | the receptionist's page `/reception`, `domain.pages.desk` a page; a visitor is a first and last name and a phone                                                                                                   |
| BKG-STAFF-001 staff   | `/admin/staff`, `domain.pages.staff` a page; roles RECEPTIONIST (`domain.staff.hotelsPerReceptionist` hotels) and ADMIN                                                                                            |
| BKG-RPT-001 reports   | `/admin/reports`; staff and hotels; CSV now, PDF and Excel later from the server                                                                                                                                   |

## Product settings (owner's decisions, 22.11.2026)

| Setting        | Hotel product                                                                                                                                                               |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Currency       | the product's currency, `identity.currency` of `product.variables.yaml` (DEF-PRC-01): every price is shown by the shared price formatter; the analyst does not ask about it |
| Files (photos) | behind one storage interface: the local disk now, an S3 bucket later; the database keeps the file's key, not its URL                                                        |
| E-mail         | a stub mailer that logs the e-mail (codes and notifications) until a mail service is connected                                                                              |

## Restaurant reference, for comparison

The same domain rules were learned from a restaurant product where Resource = table, Unit = a fixed-length slot, Period = one slot on one date. Rules that only made sense there (fixed slot grid, waiter-to-table map, dish pre-orders) are deliberately **not** in the domain package.
