---
name: booking-status-display
description: Maps booking lifecycle states to labels, visual tones and allowed actions in any UI of the booking domain. Use when a task shows a booking's state or offers change, cancel or review actions.
metadata:
  rules: BKG-LC-001, BKG-LC-002, BKG-AUTH-001, BKG-REV-001
  layers: frontend
---

# Booking state and actions

Domain rules: BKG-LC-001, BKG-LC-002, BKG-AUTH-001, BKG-REV-001.

## State → presentation

| State         | Label (product text)   | Tone    | Hint on hover      | Owner's actions (BKG-LC-002) | Tab       |
| ------------- | ---------------------- | ------- | ------------------ | ---------------------------- | --------- |
| `REQUESTED`   | Booked (not confirmed) | info    | —                  | change, cancel               | upcoming  |
| `CONFIRMED`   | Booked (confirmed)     | success | —                  | change, cancel               | upcoming  |
| `NEEDS_CALL`  | Needs clarification    | warning | "We will call you" | change, cancel               | upcoming  |
| `IN_PROGRESS` | In progress            | info    | —                  | —                            | upcoming  |
| `COMPLETED`   | Completed              | neutral | —                  | review (once)                | past      |
| `REJECTED`    | Rejected               | error   | the staff's reason | —                            | cancelled |
| `CANCELLED`   | Cancelled              | neutral | —                  | —                            | cancelled |

- Change and cancel are shown only until `domain.stay.changeWindowHours` hours before the start (BKG-LC-002); after that the booking shows its state only.
- Tabs of "My bookings": **upcoming** — active bookings whose stay has not ended; **past** — stays that have ended; **cancelled** — `REJECTED` and `CANCELLED`. Each tab is a filter of the owner's bookings on the server, newest stay first in past, nearest first in upcoming.
- The reason of a `REJECTED` booking is a tooltip on its status (on focus and on hover, so keyboards reach it); a `CANCELLED` one has none.

- **Tone** is one of info, success, warning, neutral, error; the frontend stack maps tones to its own design tokens. Colour is never the only signal: the label is always shown.
- States are an enum with the API's exact values; labels live in text constants. Never compare states as string literals in templates or components.
- An action is shown only when the lifecycle allows it **and** the user may perform it (owner, staff within assignment, admin). Hiding is UX; the server still enforces (BKG-AUTH-001).
- Review is offered once, on a `COMPLETED` booking without a review: "Review" opens the review dialog (`tpl-review-dialog`); after it is sent a toast thanks the guest and the action's place says "Review left" with a check — text, not a control (BKG-REV-001).
- Change and Cancel ask first (DEF-UI-14); the cancellation's dialog states what happens to the period ("the dates become available to others") and its closing button says «Назад».

## Tests

One test per row of the table: given the state, the label and the exact set of actions rendered.
