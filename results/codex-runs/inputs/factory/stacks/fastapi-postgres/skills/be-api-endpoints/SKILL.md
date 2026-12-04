---
name: be-api-endpoints
description: Shows how to implement an HTTP operation of the ApiContract on the fastapi-postgres stack - route declaration, schemas, status codes, declared error responses and dependency wiring. Use when a backend task adds or changes an endpoint.
---

# Endpoints that match the contract

Rules: BE-API-01 … BE-API-05, BE-ERR-02. Gate: `api-contract` (`checks/api_contract.py`).

## Procedure

1. Find the operation in the `ApiContract` fragment: method, path, parameters, request body, success code, error codes. These are fixed; a gap is a handback to `solution-architect`.
2. Write the schemas in `schemas.py` with the contract's field names. Dates are `date` (ISO `YYYY-MM-DD`), instants are aware `datetime`, money is `Decimal`.
3. Declare the route with `response_model`, `status_code` and every error code of the contract in `responses` (BE-API-02, BE-API-04).
4. The handler validates nothing by hand: Pydantic validates the shape, the service validates the rules. It calls one service method and returns a schema (BE-API-01, BE-API-03).

## Example

```python
from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.core.errors import Problem
from app.core.security import Principal, current_principal
from app.features.bookings.schemas import BookingIn, BookingOut
from app.features.bookings.service import BookingService, get_booking_service

router = APIRouter(prefix="/bookings", tags=["bookings"])


@router.post(
    "",
    response_model=BookingOut,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": Problem}, 422: {"model": Problem}},
)
async def create_booking(
    data: BookingIn,
    principal: Annotated[Principal, Depends(current_principal)],
    service: Annotated[BookingService, Depends(get_booking_service)],
) -> BookingOut:
    booking = await service.book(principal, data)
    return BookingOut.model_validate(booking)
```

## Checklist

- Path parameters have the contract's position; query parameters have its names and required flags.
- `204` responses return `None` and declare `status_code=204`.
- List endpoints take `limit` (≤ 100) and `offset`, and order by a unique key (BE-API-05).
- Run `checks/api_contract.py` (stack command `checkApiContract`) before finishing.
