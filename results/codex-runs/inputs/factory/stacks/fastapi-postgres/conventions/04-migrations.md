# BE-MIG — Migrations

[← BE-DATA](03-data.md) · [Index](README.md) · [BE-ERR →](05-errors.md)

Stack `fastapi-postgres` · 3 rules (2 auto, 1 review). Legend and terms: [Index](README.md#legend).

### BE-MIG-01 · auto

Every change of `models.py` comes with an Alembic revision in the same run, and `alembic upgrade head && alembic check` passes on an empty database (gate `migrations`): the models and the migration history describe the same schema.

### BE-MIG-02 · auto

Every revision implements `downgrade()`; a body of only `pass` is not allowed. Irreversible steps raise `NotImplementedError` with the reason.

### BE-MIG-03 · review

Constraints that guard domain invariants (exclusion, unique, check) are created in migrations with explicit names (`ck_…`, `uq_…`, `ex_…`) so error translation can match them. Schema and data migrations are separate revisions; a merged revision is never edited.

- **Lint:** unnamed `.unique()` / `.check()` and names without `uq_` / `ck_` in `migrations/`; separate schema and data migrations and never editing a merged one are the reviewer's.
