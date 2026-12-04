---
name: booking-period-validation
description: Defines how the server validates a booking period in the booking domain - start before end, lead time and advance window in the location time zone, maximum length, and the same check on create and change. Use when a server-side task accepts a period from a request.
metadata:
  rules: BKG-INV-003, BKG-INV-004
  layers: backend, qa
---

# Period validation on the server

Domain rules: BKG-INV-003, BKG-INV-004. Settings (lead time, window, maximum length) come from the Project's domain mapping, never from code constants scattered in handlers.

## What must hold

- `start < end` for every new or changed booking (BKG-INV-003).
- "Now" and "today" are taken in the **location's time zone** from one clock abstraction that tests can fix; never the server's default zone (BKG-INV-004).
- `start ≥ today(location) + lead time` and `start ≤ today(location) + advance window`.
- If the product sets a maximum length, `end − start ≤ maximum` in whole units.
- The **same** validation runs on create and on change; a change is validated like a new booking.

## Responses

A rejected period is a rule violation naming BKG-INV-003 (or BKG-INV-004 when the zone is the cause) with a message in product words: "Check-in cannot be in the past.", "A stay can last up to {maxNights} nights." (the number read from `domain.stay.maxNights`)

## Edge cases the tests must cover

| Case                                                       | Expected                 |
| ---------------------------------------------------------- | ------------------------ |
| start = today + lead − 1 unit                              | rejected                 |
| start = today + lead                                       | accepted                 |
| start = today + window + 1 day                             | rejected                 |
| end = start, end before start                              | rejected                 |
| late evening: server date already "tomorrow", location not | location's today is used |
| period crossing a DST change                               | unit count unchanged     |
