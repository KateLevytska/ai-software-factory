---
name: booking-reservation-integrity
description: Defines what the server must guarantee when a booking is created or changed in the booking domain - no overlapping active bookings under concurrency, party size within capacity, and the conflict response. Use when a server-side task creates, changes or searches bookings.
metadata:
  rules: BKG-INV-001, BKG-INV-002
  layers: backend, qa
---

# Reservation integrity on the server

Domain rules: BKG-INV-001, BKG-INV-002. Terms: `glossary.md`. Product words: the Project's domain mapping (hotel: resource = room, period = stay).

## What must hold

- For one resource, no two **active** bookings (`REQUESTED`, `CONFIRMED`, `NEEDS_CALL`, `IN_PROGRESS`) have intersecting periods. Periods are half-open `[start, end)`: a booking ending on day 3 and one starting on day 3 do not intersect (BKG-INV-001).
- The guarantee holds when requests arrive at the same time. It is enforced **atomically by the storage** (a constraint or a conditional write), never by reading availability and then writing.
- `0 < partySize ≤ capacity(resource)`; a resource without a capacity is a data error, not "unlimited" (BKG-INV-002).
- Cancelled and completed bookings do not block the period.

## Responses

| Situation                                                                      | Outcome                                                                                                      |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| period overlaps an active booking                                              | conflict, naming rule BKG-INV-001; nothing is stored                                                         |
| two concurrent requests for the same free period                               | exactly one succeeds, the other gets the conflict                                                            |
| party size 0 or above capacity                                                 | rule violation naming BKG-INV-002 and the capacity                                                           |
| touching periods                                                               | accepted                                                                                                     |
| two concurrent requests for the last free resource of a type, touching periods | both accepted                                                                                                |
| a concurrent request is still writing a candidate resource                     | wait for it or try again; never a conflict while a resource of the type may be free                          |
| storage aborts one of two concurrent writers (deadlock, serialization)         | the whole write runs again a bounded number of times; then the conflict of the rule, never an internal error |

## Booking a resource of a type

Often the client chooses a type (a double room) and the server chooses the resource. Then:

- **Candidates one by one, in one write.** A candidate the overlap guarantee refuses is skipped, not reported; the conflict of BKG-INV-001 is the answer only when no candidate is left.
- **Busy is not taken.** A lookup that skips resources another request has locked turns a concurrent request into a false conflict. Wait for the lock, or try that candidate again.
- **A rule across two records is serialised on one of them.** The upper bound of BKG-INV-002 compares a booking's party with the capacity of its type: the booking reads the type with a shared lock, and a change of the capacity takes an exclusive lock on that same record. Locking any other record (the location) lets both pass.
- **An aborted write is not the user's fault.** Storage may abort one of two writers that wait for each other. Run the whole write again a bounded number of times, then answer with the conflict of the rule.

## Availability search

The search answers with resources that have capacity ≥ party size and no active booking overlapping the requested period, using the same overlap definition as the write path. The search result is advisory; the write path is the authority, so the client must still handle the conflict.

## Tests

One test per row of the table above, each marked with its rule id, plus the concurrent cases as real races (parallel requests), not a sequence: two bookings of the last free resource of a type for overlapping periods (one accepted, one conflict) and for touching periods (both accepted), and a capacity change racing a booking (never a booking above capacity).
