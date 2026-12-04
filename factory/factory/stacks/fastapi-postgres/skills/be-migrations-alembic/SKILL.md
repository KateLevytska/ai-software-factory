---
name: be-migrations-alembic
description: Shows how to add an Alembic revision on the fastapi-postgres stack so that models and schema stay in sync - autogenerate, named constraints, reversible downgrade and the migrations gate. Use when a backend task changes models.py.
---

# Migrations with Alembic

Rules: BE-MIG-01, BE-MIG-02, BE-MIG-03. Gate: `migrations` (`alembic upgrade head && alembic check`).

## Procedure

1. Change `models.py`.
2. Generate the revision from the backend root: `uv run alembic revision --autogenerate -m "bookings: add period constraint"`.
3. Read it. Autogenerate does not see exclusion constraints, extensions or data steps; add them by hand with explicit names (`ex_…`, `uq_…`, `ck_…`).
4. Implement `downgrade()` as the exact reverse. If a step cannot be reversed, raise `NotImplementedError("why")` — an empty `pass` is rejected (BE-MIG-02).
5. Run `uv run alembic upgrade head && uv run alembic check` against an empty database. `check` fails when models and migrations differ (BE-MIG-01).
6. Report the revision in `migrations` of your result and the file in `changedFiles`.

## Example

```python
def upgrade() -> None:
    op.create_table(
        "bookings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("room_id", sa.Integer(), sa.ForeignKey("rooms.id"), nullable=False),
        sa.Column("check_in", sa.Date(), nullable=False),
        sa.Column("check_out", sa.Date(), nullable=False),
        sa.CheckConstraint("check_in < check_out", name="ck_bookings_period"),
    )


def downgrade() -> None:
    op.drop_table("bookings")
```

## Don't

- Edit a revision that is already merged; add a new one.
- Mix a data backfill into a schema revision.
