---
name: be-db-models-repositories
description: Shows how to declare SQLAlchemy 2 models and write async repositories on the fastapi-postgres stack - typed columns, aware date-times, bound parameters and owner-filtered queries. Use when a backend task reads or stores data.
---

# Models and repositories

Rules: BE-DATA-01, BE-DATA-02, BE-DATA-03, BE-DATA-05, BE-DATA-06, BE-DATA-07, BE-SEC-02.

## Models

```python
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id"))
    owner_id: Mapped[int] = mapped_column(index=True)
    check_in: Mapped[date]
    check_out: Mapped[date]
    status: Mapped[str] = mapped_column(default="REQUESTED")
    total: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
```

- Typed `Mapped[...]` only; no `Column(...)` (BE-DATA-01).
- `DateTime(timezone=True)` always; date-only periods use `date` (BE-DATA-05).
- Money is `Numeric(12, 2)` / `Decimal` (BE-DATA-06).

## Repositories

```python
class BookingRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def for_owner(self, owner_id: int, limit: int, offset: int) -> list[Booking]:
        query = (
            select(Booking)
            .where(Booking.owner_id == owner_id)
            .order_by(Booking.check_in, Booking.id)
            .limit(limit)
            .offset(offset)
        )
        return list((await self.session.scalars(query)).all())

    async def add(self, booking: Booking) -> Booking:
        self.session.add(booking)
        await self.session.flush()  # surfaces constraint violations inside the caller's transaction
        return booking
```

- `AsyncSession` only (BE-DATA-07).
- Expression API or bound parameters; never format SQL strings (BE-DATA-02).
- `flush()`, never `commit()` or `rollback()`: the service owns the transaction (BE-DATA-03).
- Owned data is filtered by owner in the query itself (BE-SEC-02).
