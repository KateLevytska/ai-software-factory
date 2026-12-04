---
name: booking-date-range-nights
description: Defines how a booking period is entered and shown in any UI of the booking domain - half-open periods, unit counting, location time zone, limits and edge cases. Use when a task adds or changes a period picker, a period summary or a price per unit.
metadata:
  rules: BKG-INV-003, BKG-INV-004
  layers: frontend
---

# Booking period in the UI

Domain rules: BKG-INV-003, BKG-INV-004, BKG-INV-001. Terms: `glossary.md`. Product words and limits: the Project's domain mapping (e.g. hotel: period = stay, unit = night).

## Behaviour

- A period is chosen as **start** and **end**; `end` is exclusive. The UI states the count of units (`3 nights`), computed as `end − start` in whole units — never by counting the selected calendar cells.
- Dates are local to the **location time zone** (BKG-INV-004). Build them from date parts in that zone; do not let the browser's zone shift a date. Send and receive dates in the format the ApiContract defines (ISO `YYYY-MM-DD` for date-only periods).
- The earliest selectable start is "today" in the location zone plus the lead time; the latest is the advance window (BKG-INV-003). Values come from the domain mapping settings or the API, never hard-coded in components.
- Choosing a start moves an invalid end to the first valid one (start + 1 unit) instead of showing an error.
- A maximum period length (if the product sets one) disables later end dates and explains why.

## Edge cases the tests must cover

| Case                                                   | Expected                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------ |
| end = start                                            | invalid, message "choose at least one {unit}"                |
| end before start                                       | impossible to select, or corrected to start + 1 unit         |
| period crossing a DST change                           | unit count unchanged (counting dates, not hours)             |
| start = today in the location zone late in the evening | still selectable; "today" is not taken from the browser zone |
| start beyond the window                                | not selectable                                               |

## Implementation pointers

Put the unit counting in one pure helper (`countNights`-style) with its own spec and use it everywhere: summary, price, validation. Validation of the period is one reusable rule shared by search and booking forms (see `booking-ui-validation`).
