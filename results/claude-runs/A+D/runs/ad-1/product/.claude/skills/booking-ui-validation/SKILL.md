---
name: booking-ui-validation
description: Lists the client-side validation the booking domain requires, the messages it shows, and how server errors for the same rules are displayed. Use when a task adds or changes any booking-related form - search, book, change, staff booking or review.
metadata:
  rules: BKG-INV-002, BKG-INV-003, BKG-AUTH-001, BKG-REV-001
  layers: frontend
---

# Booking validation in the UI

Domain rules: BKG-INV-002, BKG-INV-003, BKG-INV-004, BKG-REV-001, BKG-AUTH-001.

Client validation exists to help the user; the server's verdict is final and its messages are shown on the matching field.

## Rules per field

| Field                 | Rule                                                                                                         | Domain rule  |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | ------------ |
| period                | end after start; start within lead time and window; length ≤ product maximum                                 | BKG-INV-003  |
| party size            | integer, 1 … capacity of the chosen resource (or the product maximum while searching)                        | BKG-INV-002  |
| review rating         | integer `fields.ratingMin` … `fields.ratingMax`, optional                                                    | BKG-REV-001  |
| review comment        | ≤ `domain.reviews.commentMaxLength` characters, with a visible counter, optional; rating or comment required | BKG-REV-001  |
| guest (staff booking) | required name and contact; optional link to a registered user                                                | BKG-AUTH-001 |

## Principles

- One reusable validator per rule (e.g. a period-range validator) used by every form that has the field; each has its own spec with the boundary values from `invariants.md`.
- Messages come from text constants and name the limit ("up to 4 guests in this room"), not only "invalid".
- Messages appear after the field is touched or on submit, not while the user is still typing the first character.
- Server field errors (`fieldErrors` with the same field names as the ApiContract) are shown on the field; a conflict (BKG-INV-001) is shown as described in `booking-availability-search`.
- The submit is disabled while the form is invalid (DEF-FLD-10), and every touched invalid field shows why under it: a disabled button is never the only feedback.

## Tests

For each rule: the boundary that passes, the boundary that fails, and the displayed message.
