---
name: be-auth-ownership
description: Shows how ownership and roles are enforced on the fastapi-postgres stack - the current principal dependency, require_role on routes, owner filters in queries and acting on behalf. Use when a backend task reads or changes data that belongs to a user or is limited to a role.
---

# Ownership and roles

Rules: BE-SEC-02, BE-SEC-04, BE-ERR-02.

## Principal and roles

```python
@router.get("/me", response_model=list[BookingOut])
async def my_bookings(
    principal: Annotated[Principal, Depends(current_principal)],
    service: Annotated[BookingService, Depends(get_booking_service)],
) -> list[BookingOut]: ...


@router.post(
    "/on-behalf",
    response_model=BookingOut,
    status_code=201,
    dependencies=[Depends(require_role(Role.RECEPTIONIST, Role.ADMIN))],
)
async def book_for_guest(...) -> BookingOut: ...
```

Roles are checked by dependencies on the route, never by `if` in the handler (BE-SEC-04).

## Ownership in the query

```python
async def get_owned(self, booking_id: int, owner_id: int) -> Booking | None:
    return await self.session.scalar(
        select(Booking).where(Booking.id == booking_id, Booking.owner_id == owner_id)
    )
```

The service raises `NotFound` when this returns `None`: another user's booking is indistinguishable from a missing one (BE-SEC-02).

## Acting on behalf

Staff create **one** record: `owner_id` = the guest, `created_by` = the staff member. Assignment (e.g. the receptionist's hotel) is part of the query or the check before the write; outside it the service raises `Forbidden`.
