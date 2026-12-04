# BE-DATA — Data access and transactions

[← BE-API](02-api.md) · [Index](README.md) · [BE-MIG →](04-migrations.md)

Stack `fastapi-postgres` · 7 rules (5 auto, 2 review). Legend and terms: [Index](README.md#legend).

### BE-DATA-01 · auto

Models use typed SQLAlchemy 2.0 declarations (`Mapped[...]`, `mapped_column`). The legacy `Column(...)` style is not used in `models.py`.

### BE-DATA-02 · auto

SQL is never built by string formatting: no f-strings, `%` or `.format()` inside `text(...)` or `execute(...)`. Use the expression API or bound parameters.

### BE-DATA-03 · auto

A repository never calls `commit()` or `rollback()`. The service method that implements one use case owns the unit of work (`async with session.begin():`), so a use case commits all of its changes or none.

- **Fixed:** the reference wrote the reservation and then updated availability in a separate call; a failure between them left a booking without a blocked slot.

### BE-DATA-04 · review

An invariant that must hold under concurrent requests is enforced by the database (unique, check or exclusion constraint, or `SELECT … FOR UPDATE` on the parent row), never by "read, check in Python, then write". The violation is translated into a domain error (BE-ERR-04).

- **Fixed:** the reference checked slot availability and then inserted; two parallel requests both succeeded.

### BE-DATA-05 · auto

Date-times are timezone-aware: no `datetime.now()` without a zone, no `datetime.utcnow()`, and `DateTime` columns are declared with `timezone=True`. Business "now" comes from `core/clock.py` so tests can fix it.

- **Fixed:** the reference mixed naive `datetime.now()` with a hard-coded `Europe/Kyiv` in seven places.

### BE-DATA-06 · review

Money is `Decimal` in Python and `Numeric(12, 2)` in the database, never `float`.

### BE-DATA-07 · auto

Database access is asynchronous: `AsyncSession` and `create_async_engine` with `asyncpg`. The synchronous `Session` and `create_engine` are not imported in `app/` (migrations may use them).
