---
name: be-migrations-kysely
description: Shows how to add a Kysely migration on the fastify-postgres stack so that the schema, the Database type and the migration history stay in sync - up and a real down, named constraints, and the migrations gate that applies, reverts and re-applies everything. Use when a backend task changes src/core/db-schema.ts.
---

# Migrations with Kysely

Rules: BE-MIG-01, BE-MIG-02, BE-MIG-03, BE-MIG-04, BE-DATA-05. Gate: `migrations` (`node --experimental-transform-types scripts/migrate.ts check --test`).

## Procedure

1. Change the table types in `src/core/db-schema.ts`.
2. Add `migrations/NNNN_<slug>.ts` with the next number. Kysely runs them in name order.
3. Write `up` with the schema builder; use `sql` only for what it lacks (extensions, exclusion constraints). Name every constraint (`ck_…`, `uq_…`, `ex_…`).
4. Write `down` as the exact reverse. If a step cannot be reversed, throw an `Error` with the reason — an empty `down` is rejected (BE-MIG-02).
5. Run `node --experimental-transform-types scripts/migrate.ts check --test` on the test database: latest, down to zero, latest again (BE-MIG-01).
6. Report the migration in `migrations` of your result and the file in `changedFiles`.

## Example

```ts
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('bookings')
    .addColumn('id', 'serial', column => column.primaryKey())
    .addColumn('room_id', 'integer', column => column.notNull().references('rooms.id'))
    .addColumn('check_in', 'date', column => column.notNull())
    .addColumn('check_out', 'date', column => column.notNull())
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addCheckConstraint('ck_bookings_stay', sql`check_in < check_out`)
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('bookings').execute();
}
```

Timestamps are `timestamptz`, never `timestamp` (BE-DATA-05).

## Don't

- Edit a migration that is already merged; add a new one.
- Mix a data backfill into a schema migration.
