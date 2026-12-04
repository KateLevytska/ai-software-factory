# BE-DATA — Data access and transactions

[← BE-API](02-api.md) · [Index](README.md) · [BE-MIG →](04-migrations.md)

Stack `fastify-postgres` · 7 rules (5 auto, 2 review). Legend and terms: [Index](README.md#legend).

### BE-DATA-01 · auto

Queries are typed: table types live in `src/core/db-schema.ts`, data access uses `Kysely<Database>`, and repositories contain no `any` (`Kysely<any>`, `as any`, `: any`).

### BE-DATA-02 · auto

SQL is never built from strings: no `sql.raw(`, no `sql.lit(` with input, no `pool.query(` or `client.query(` with an interpolated template. Use the query builder or the `sql` tag with bound values.

### BE-DATA-03 · auto

A repository never starts or ends a transaction (`.transaction()`, `BEGIN`, `COMMIT`, `ROLLBACK`). It receives the executor (`Kysely<Database>` or `Transaction<Database>`) from the service, which owns the unit of work (`db.transaction().execute(async trx => …)`): a use case stores all of its changes or none.

- **Fixed:** the reference wrote the reservation and then updated availability in a separate call; a failure between them left a booking without a blocked slot.

### BE-DATA-04 · review

An invariant that must hold under concurrent requests is enforced by the database (unique, check or exclusion constraint, or `SELECT … FOR UPDATE` on the parent row), never by "read, check in TypeScript, then write". The violation is translated into a domain error (BE-ERR-04).

- **Fixed:** the reference checked slot availability and then inserted; two parallel requests both succeeded.

### BE-DATA-05 · auto

Business time comes from the `Clock` (`src/core/clock.ts`), in the location's time zone: no `new Date()` or `Date.now()` elsewhere in `src/`, and timestamp columns are `timestamptz`, never `timestamp`.

- **Fixed:** the reference mixed naive `datetime.now()` with a hard-coded `Europe/Kyiv` in seven places.

### BE-DATA-06 · review

Money is `numeric(12, 2)` in the database and a decimal string in the API, never a binary floating-point `number` in arithmetic that is stored or billed.

### BE-DATA-07 · auto

Only `src/core/db.ts` creates the connection pool and the `Kysely` instance (`new Pool(`, `new Kysely(`); everything else receives them.
