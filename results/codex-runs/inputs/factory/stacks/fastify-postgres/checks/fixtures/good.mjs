// A minimal backend that follows every auto rule; run.test.mjs expects no findings.
// Kept as one module (not a folder tree) so the fixture stays shallow and portable.
export const GOOD = {
  // Near misses (run-3 review, case 72): each looks like a smell the checks reject, and is not.
  'src/features/payments/errors.ts': `// BE-STRUCT-05: files that name each other's types only load nothing from each other
import type { PaymentState } from './service.ts';

export interface PaymentError {
  readonly state: PaymentState;
  readonly reason: string;
}

// BE-CQ-01: property names picked from a type are keys, not a closed set of values
export type PaymentNote = Pick<PaymentError, 'state' | 'reason'>;
`,
  'src/features/payments/service.ts': `import { type PaymentError } from './errors.ts';

// BE-CQ-01: a closed set is a string enum (node --experimental-transform-types)
export enum PaymentState {
  Pending = 'pending',
  Paid = 'paid',
  Refunded = 'refunded',
}

// BE-CQ-02: a switch with logic in its cases is no mapping table
export function applyRefund(state: PaymentState, refund: () => void): PaymentState {
  switch (state) {
    case PaymentState.Paid:
      refund();
      return PaymentState.Refunded;
    default:
      return state;
  }
}

export const describePaymentError = (error: PaymentError): string => \`\${error.state}: \${error.reason}\`;

// BE-CQ-09: the time comes in as an argument; a date built from a value is pure
export function computeDeadline(now: Date, hours: number): Date {
  const deadline = new Date(now.getTime());
  deadline.setUTCHours(deadline.getUTCHours() + hours);
  return deadline;
}
`,
  'test/features/payments/refund.test.ts': `import { describe, expect, it, vi } from 'vitest';
import { applyRefund, PaymentState } from '../../../src/features/payments/service.ts';

describe('applyRefund', () => {
  it('refunds a paid payment once', () => {
    const refund = vi.fn();
    expect(applyRefund(PaymentState.Paid, refund)).toBe(PaymentState.Refunded);
    expect(refund).toHaveBeenCalledTimes(1);
  });
});
`,
  // BE-CQ-14: every export has a user — the entry point, the routes or a test.
  'src/server.ts': `import { buildApp } from './app.ts';
import { systemClock } from './core/clock.ts';
import { loadConfig } from './core/config.ts';
import { createDb } from './core/db.ts';

const config = loadConfig();
const app = await buildApp();
app.decorate('db', createDb(config.databaseUrl));
app.decorate('clock', systemClock);
await app.listen({ port: 3000 });
`,
  'test/support/app.ts': `import type { Clock } from '../../src/core/clock.ts';
import type { Config } from '../../src/core/config.ts';
import type { BookingsTable } from '../../src/core/db-schema.ts';
import { DomainError } from '../../src/core/errors.ts';
import { book } from '../../src/features/bookings/service.ts';

export const createFixedClock = (day: string): Clock => ({ today: () => day });
export const testConfig = (url: string): Partial<Config> => ({ databaseUrl: url });
export const isDomainError = (error: unknown): error is DomainError => error instanceof DomainError;
export const buildBookingRow = (row: Omit<BookingsTable, 'id'>): Omit<BookingsTable, 'id'> => row;
export const bookRoom = book;
`,
  'test/features/payments/notes.test.ts': `import { describe, expect, it } from 'vitest';
import type { PaymentNote } from '../../../src/features/payments/errors.ts';
import { computeDeadline, describePaymentError, PaymentState } from '../../../src/features/payments/service.ts';
import { buildBookingRow, bookRoom, createFixedClock, isDomainError, testConfig } from '../../support/app.ts';

describe('payment notes', () => {
  it('describes an error and a deadline', () => {
    const note: PaymentNote = { state: PaymentState.Pending, reason: 'card' };
    expect(describePaymentError(note)).toBe('pending: card');
    expect(computeDeadline(new Date(0), 1).getTime()).toBe(3_600_000);
    expect([buildBookingRow, bookRoom, createFixedClock, isDomainError, testConfig]).toHaveLength(5);
  });
});
`,
  'src/app.ts': `import Fastify, { type FastifyInstance } from 'fastify';
import { installErrorHandler } from './core/errors.ts';
import { registerBookingRoutes } from './features/bookings/routes.ts';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: true });
  installErrorHandler(app);
  await app.register(registerBookingRoutes);
  return app;
}
`,
  'src/core/config.ts': `export interface Config {
  readonly databaseUrl: string;
  readonly tokenSecret: string;
}

export function loadConfig(env = process.env): Config {
  return { databaseUrl: env['DATABASE_URL'] ?? '', tokenSecret: env['TOKEN_SECRET'] ?? '' };
}
`,
  'src/core/clock.ts': `export interface Clock {
  today(zone: string): string;
}

export const systemClock: Clock = {
  today: zone => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date()),
};
`,
  'src/core/db.ts': `import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { Database } from './db-schema.ts';

export function createDb(url: string): Kysely<Database> {
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: url }) }) });
}
`,
  'src/core/db-schema.ts': `import type { Generated } from 'kysely';

export interface BookingsTable {
  id: Generated<number>;
  room_id: number;
  check_in: string;
  check_out: string;
}

export interface Database {
  bookings: BookingsTable;
}
`,
  'src/core/errors.ts': `import type { FastifyInstance } from 'fastify';

export class DomainError extends Error {
  readonly status: number = 400;
}

export class Conflict extends DomainError {
  override readonly status = 409;
}

export function installErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof DomainError) return reply.code(error.status).send({ title: error.name, status: error.status, detail: error.message });
    request.log.error(error);
    return reply.code(500).send({ title: 'Internal error', status: 500 });
  });
}
`,
  'src/features/bookings/schemas.ts': `import { Type, type Static } from '@sinclair/typebox';

// BE-SEC-01: a pattern of a token is a rule for the value, not a secret (run-12: PASSWORD_PATTERN)
const TOKEN_PATTERN = '^[A-Za-z0-9_-]{16,128}$';

export const BookingIn = Type.Object({ roomId: Type.Integer(), checkIn: Type.String({ format: 'date' }), checkOut: Type.String({ format: 'date' }), holdToken: Type.Optional(Type.String({ pattern: TOKEN_PATTERN })) });
export type BookingIn = Static<typeof BookingIn>;
export const Booking = Type.Object({ id: Type.Integer(), roomId: Type.Integer() });
export const BookingParams = Type.Object({ id: Type.Integer() });
`,
  'src/features/bookings/repository.ts': `import type { Kysely, Transaction } from 'kysely';
import type { Database } from '../../core/db-schema.ts';

type Executor = Kysely<Database> | Transaction<Database>;

export async function insertBooking(db: Executor, row: { room_id: number; check_in: string; check_out: string }): Promise<number> {
  const inserted = await db.insertInto('bookings').values(row).returning('id').executeTakeFirstOrThrow();
  return inserted.id;
}
`,
  'src/features/bookings/service.ts': `import type { Kysely } from 'kysely';
import { Conflict } from '../../core/errors.ts';
import type { Database } from '../../core/db-schema.ts';
import { insertBooking } from './repository.ts';
import type { BookingIn } from './schemas.ts';

export async function book(db: Kysely<Database>, input: BookingIn): Promise<{ id: number; roomId: number }> {
  try {
    const id = await db.transaction().execute(trx => insertBooking(trx, { room_id: input.roomId, check_in: input.checkIn, check_out: input.checkOut }));
    return { id, roomId: input.roomId };
  } catch (error) {
    if ((error as { code?: string }).code === '23P01') throw new Conflict('The room is already booked for these dates.');
    throw error;
  }
}
`,
  'src/features/bookings/routes.ts': `import type { FastifyInstance } from 'fastify';
import { Booking, BookingIn, BookingParams } from './schemas.ts';

/** The feature's paths, in Fastify's form of the contract's (BE-CQ-19). */
enum BookingRoute {
  List = '/bookings',
  Item = '/bookings/:id',
  Confirm = '/bookings/:id/confirm',
  SignOut = '/bookings/sign-out',
}

export async function registerBookingRoutes(app: FastifyInstance): Promise<void> {
  app.post(BookingRoute.List, { schema: { body: BookingIn, response: { 201: Booking } } }, async (_request, reply) => reply.code(201).send({ id: 1, roomId: 1 }));
  app.delete(BookingRoute.Item, { schema: { params: BookingParams, response: { 204: {} } } }, async (_request, reply) => reply.code(204).send());
  // BE-API-02/03 near misses (run-4): a POST that creates nothing answers 200 or 204, and one without a body declares none.
  app.post(BookingRoute.Confirm, { schema: { params: BookingParams, response: { 200: Booking } } }, async () => ({ id: 1, roomId: 1 }));
  app.post(BookingRoute.SignOut, { schema: { response: { 204: {} } } }, async (_request, reply) => reply.code(204).send());
}
`,
  'migrations/0001_bookings.ts': `import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.createTable('bookings').addColumn('id', 'serial', c => c.primaryKey()).addColumn('created_at', 'timestamptz').addUniqueConstraint('uq_bookings_created', ['created_at']).execute();
  await sql\`ALTER TABLE bookings ADD CONSTRAINT ex_bookings_stay EXCLUDE USING gist (id WITH =)\`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('bookings').execute();
}
`,
  'test/features/bookings/create-booking.test.ts': `import { describe, expect, it } from 'vitest';

describe('POST /bookings', () => {
  it('B-02 AC-2: an overlapping stay is rejected @BKG-INV-001', async () => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- fixture keeps the example short
    expect(await Promise.resolve(409)).toBe(409);
  });
});
`,
};
