---
name: booking-availability-search
description: Describes the availability search flow of the booking domain - inputs, request timing, result states, conflict handling and what each result shows. Use when a task builds or changes a search for bookable resources or the step from a result to a booking.
metadata:
  rules: BKG-INV-001, BKG-INV-002
  layers: frontend
---

# Availability search

Domain rules: BKG-INV-001, BKG-INV-002, BKG-INV-003. Scenario: `scenarios.md` S-01, S-02.

## Flow

1. Inputs: period (see `booking-date-range-nights`), party size, and the product's location filter if any. Party size is a whole number from 1 to the largest capacity the product offers.
2. Search runs only when the inputs are valid (BKG-INV-003) — on submit, or debounced after a change if the product searches live. An invalid input never triggers a request.
3. The server is the source of availability. The UI never filters "available" resources by itself from a full list; it shows what the availability endpoint returns for the period and party size.
4. Each result shows: resource name/type, capacity, price for the whole period and per unit, and the action to book. Totals use the same unit count as the period summary.
5. States: loading, error with retry, empty ("nothing free for these dates — try other dates"), results.

## Booking from a result

- The selected period and party size travel with the selection; the user does not re-enter them.
- Availability can change between search and booking. A conflict from the server (BKG-INV-001) is shown as "this {resource} was just booked", and the results are refreshed — never as a generic error.
- After a successful booking the user lands on the booking's details with its state (see `booking-status-display`).

## Tests

- Invalid period → no request is sent.
- Request carries the period in the contract's format and the party size.
- Empty and error states render their texts; retry repeats the same request.
- Conflict on booking → conflict message and a new search request.
