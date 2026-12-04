# BE-MIG — Migrations

[← BE-DATA](03-data.md) · [Index](README.md) · [BE-ERR →](05-errors.md)

Stack `fastify-postgres` · 4 rules (3 auto, 1 review). Legend and terms: [Index](README.md#legend).

### BE-MIG-01 · auto

Every change of `src/core/db-schema.ts` comes with a migration in the same run, and `node --experimental-transform-types scripts/migrate.ts check --test` passes on the test database (gate `migrations`): it migrates to the latest version, down to zero and up again, so every migration applies and reverts.

### BE-MIG-02 · auto

Every migration exports `up` and a `down` that really reverts it; an empty `down` is not allowed. An irreversible step throws an `Error` with the reason.

### BE-MIG-03 · review

Schema and data migrations are separate files; a merged migration is never edited. The names of constraints are BE-MIG-04's.

### BE-MIG-04 · auto

Constraints that guard domain invariants (exclusion, unique, check) are created with explicit names that say their kind — `ex_…`, `uq_…`, `ck_…` — so the error translation can match them (`addUniqueConstraint('uq_rooms_number', …)`, `ADD CONSTRAINT ex_bookings_room_stay EXCLUDE …`). An unnamed column constraint (`.unique()`, `.check(…)`) or a bare `UNIQUE (…)`, `CHECK (…)`, `EXCLUDE USING …` gets a name Postgres makes up, which no translation knows.

- **Why:** run-8: BE-MIG-03 said «Lint» but no check existed; the constraint names were the reviewer's to notice.
