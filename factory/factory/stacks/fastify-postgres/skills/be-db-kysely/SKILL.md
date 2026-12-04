---
name: be-db-kysely
description: Shows how to describe tables and write repositories with Kysely on the fastify-postgres stack - one Database type, typed queries, bound values, executors passed in, owner-filtered queries and decimal money. Use when a backend task reads or stores data.
---

# Tables and repositories with Kysely

Rules: BE-DATA-01, BE-DATA-02, BE-DATA-03, BE-DATA-06, BE-DATA-07, BE-SEC-02.

## Table types (`src/core/db-schema.ts`)

```ts
import type { ColumnType, Generated } from 'kysely';

export enum BookingStatus {
  Requested = 'REQUESTED',
  Confirmed = 'CONFIRMED',
  NeedsCall = 'NEEDS_CALL',
  Rejected = 'REJECTED',
  Cancelled = 'CANCELLED',
  InProgress = 'IN_PROGRESS',
  Completed = 'COMPLETED',
}

export interface BookingsTable {
  id: Generated<number>;
  room_id: number;
  owner_id: string;
  check_in: ColumnType<string, string, never>; // date as YYYY-MM-DD
  check_out: ColumnType<string, string, never>;
  guests: number;
  status: BookingStatus; // a string enum (BE-CQ-01); the migration's check constraint lists the same values
  total: string; // numeric(12,2) as a decimal string
  created_at: Generated<Date>;
}

export interface Database {
  bookings: BookingsTable;
  rooms: RoomsTable;
}
```

One `Database` type for the whole schema, changed together with a migration (BE-MIG-01). Date-only columns travel as `YYYY-MM-DD` strings (the pool's type parser is set in `core/db.ts`), money as decimal strings (BE-DATA-06).

## Repositories

```ts
import type { Executor } from '../../core/db.ts';

/** One page of an owner's bookings: three values travel as one object (BE-CQ-03). */
interface OwnerPage {
  readonly ownerId: string;
  readonly limit: number;
  readonly offset: number;
}

export function listForOwner(db: Executor, page: OwnerPage) {
  return db
    .selectFrom('bookings')
    .selectAll()
    .where('owner_id', '=', page.ownerId)
    .orderBy('check_in')
    .orderBy('id')
    .limit(page.limit)
    .offset(page.offset)
    .execute();
}
```

- Typed builder only; no `any` (BE-DATA-01). Values are bound; never `sql.raw` or interpolated `query()` (BE-DATA-02).
- The repository receives the executor; it never calls `.transaction()` (BE-DATA-03).
- Owned data is filtered by owner in the query itself (BE-SEC-02).
- The pool and `Kysely` exist only in `core/db.ts` (BE-DATA-07).
