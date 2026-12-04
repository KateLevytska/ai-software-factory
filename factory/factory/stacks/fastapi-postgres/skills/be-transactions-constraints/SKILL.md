---
name: be-transactions-constraints
description: Shows how a use case keeps a domain invariant true under concurrent requests on the fastapi-postgres stack - one transaction per use case, PostgreSQL constraints (exclusion, unique, check) and translation of violations into domain errors. Use when a backend task writes data guarded by a domain rule.
---

# Transactions and constraints

Rules: BE-DATA-03, BE-DATA-04, BE-ERR-04, BE-MIG-03, BE-TEST-03.

## One use case, one transaction

```python
class BookingService:
    async def book(self, principal: Principal, data: BookingIn) -> Booking:
        try:
            async with self.session.begin():
                room = await self.rooms.get_for_booking(data.room_id)
                check_party_size(room, data.guests)            # RuleViolation, rule BKG-INV-002
                check_period(self.clock, room.hotel_zone, data)  # RuleViolation, rule BKG-INV-003
                return await self.bookings.add(Booking.from_request(principal, room, data))
        except IntegrityError as error:
            raise conflict_from(error) from error
```

The service opens the transaction; repositories only `flush()` (BE-DATA-03). Either everything of the use case is stored or nothing.

## The database guards concurrency

A check in Python is not enough: two requests can both pass it before either writes (BE-DATA-04). Express the invariant as a constraint in the migration (BE-MIG-03):

```python
# no two active bookings of one room overlap: BKG-INV-001
op.execute("CREATE EXTENSION IF NOT EXISTS btree_gist")
op.execute(
    """
    ALTER TABLE bookings ADD CONSTRAINT ex_bookings_room_period
    EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
    WHERE (status IN ('REQUESTED', 'CONFIRMED', 'NEEDS_CALL', 'IN_PROGRESS'))
    """
)
```

The half-open range `'[)'` makes touching periods legal (check-out day = next check-in day).

## Translate violations

```python
CONSTRAINT_ERRORS = {"ex_bookings_room_period": ("BKG-INV-001", "The room is already booked for these dates.")}


def conflict_from(error: IntegrityError) -> DomainError:
    name = getattr(error.orig, "constraint_name", None)
    if name in CONSTRAINT_ERRORS:
        rule, message = CONSTRAINT_ERRORS[name]
        return Conflict(message, rule=rule)
    raise error
```

An unknown constraint is re-raised (it is a bug), a known one becomes 409 with the rule id (BE-ERR-04).

## Prove it

Write the race as a test: two `asyncio.gather` requests for the same free period, exactly one `201` and one `409` (BE-TEST-03).
