import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { sql } from 'kysely';
import type { LightMyRequestResponse } from 'fastify';
import { buildApp, type App } from '../src/app.ts';
import { createDb, migrateToLatest, type Db } from '../src/core/db.ts';
import { MemoryMailer } from '../src/core/mail.ts';
import { LocalDiskStorage } from '../src/core/storage.ts';
import { ensureFirstAdmin } from '../src/setup.ts';
import { addDays } from '../src/core/dates.ts';
import '../src/core/config.ts';

export const ADMIN = { email: 'admin@test.ua', password: 'Admin12345', firstName: 'Адмін', lastName: 'Тестовий' };
export const PASSWORD = 'Secret123';

export interface TestContext {
  app: App;
  db: Db;
  mailer: MemoryMailer;
  /** Moves the application's clock. */
  setNow(date: Date | string): void;
  now(): Date;
  close(): Promise<void>;
}

/** A fresh application on an empty test database. */
export async function createTestContext(): Promise<TestContext> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is not set');
  const db = createDb(url);
  await sql`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`.execute(db);
  await migrateToLatest(db);
  await ensureFirstAdmin(db, ADMIN);
  const mailer = new MemoryMailer();
  let current = new Date();
  const storage = new LocalDiskStorage(await mkdtemp(path.join(tmpdir(), 'yourchoice-test-')));
  const app = await buildApp({ db, mailer, storage, clock: () => current });
  return {
    app,
    db,
    mailer,
    setNow: (date) => {
      current = new Date(date);
    },
    now: () => current,
    close: async () => {
      await app.close();
      await db.destroy();
    },
  };
}

export interface CallOptions {
  token?: string;
  body?: unknown;
  query?: Record<string, string | number>;
  headers?: Record<string, string>;
  payload?: Buffer;
}

export async function call(ctx: TestContext, method: string, url: string, options: CallOptions = {}) {
  const response: LightMyRequestResponse = await ctx.app.inject({
    method: method as 'GET',
    url: `/api${url}`,
    query: options.query ? Object.fromEntries(Object.entries(options.query).map(([k, v]) => [k, String(v)])) : undefined,
    headers: { ...(options.token ? { authorization: `Bearer ${options.token}` } : {}), ...options.headers },
    ...(options.payload ? { payload: options.payload } : options.body !== undefined ? { payload: options.body as object } : {}),
  });
  // Tests read the answers loosely and assert their shape with expect().
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let json: any = null;
  try {
    json = response.json();
  } catch {
    json = null;
  }
  return { status: response.statusCode, json, text: response.body, headers: response.headers };
}

export function codeFrom(mailer: MemoryMailer, email: string): string {
  const letter = mailer.lastTo(email);
  const code = letter?.text.match(/\b(\d{6})\b/)?.[1];
  if (!code) throw new Error(`No code was sent to ${email}`);
  return code;
}

export async function login(ctx: TestContext, email: string, password: string): Promise<string> {
  const response = await call(ctx, 'POST', '/auth/login', { body: { email, password } });
  if (response.status !== 200) throw new Error(`Login of ${email} failed: ${response.text}`);
  return response.json.token;
}

export const adminToken = (ctx: TestContext) => login(ctx, ADMIN.email, ADMIN.password);

let counter = 0;
export const uniqueEmail = (prefix = 'user') => `${prefix}.${Date.now()}.${++counter}@test.ua`;

export async function registerCustomer(ctx: TestContext, options: { phone?: string | null; email?: string } = {}) {
  const email = options.email ?? uniqueEmail('customer');
  const registered = await call(ctx, 'POST', '/auth/register', {
    body: { firstName: 'Олена', lastName: 'Гостьова', email, password: PASSWORD, passwordConfirmation: PASSWORD },
  });
  if (registered.status !== 201) throw new Error(`Registration failed: ${registered.text}`);
  const confirmed = await call(ctx, 'POST', '/auth/confirm-email', { body: { email, code: codeFrom(ctx.mailer, email) } });
  const token: string = confirmed.json.token;
  const phone = options.phone === undefined ? '+380501234567' : options.phone;
  if (phone) {
    await call(ctx, 'PATCH', '/me', { token, body: { firstName: 'Олена', lastName: 'Гостьова', phone } });
  }
  return { email, token, id: confirmed.json.user.id as number };
}

export const HOTEL = {
  name: 'Готель Тест',
  city: 'Київ',
  address: 'вул. Хрещатик, 1',
  timeZone: 'Europe/Kyiv',
  description: 'Затишний готель у центрі',
  amenities: ['wifi', 'breakfast'],
  checkInTime: '14:00',
  checkOutTime: '12:00',
};

export const ROOM = {
  number: '101',
  name: 'Стандарт з двоспальним ліжком',
  category: 'standard',
  capacity: 2,
  pricePerNight: 2200,
  area: 20,
  beds: '1 двоспальне ліжко',
  description: 'Тихий номер',
  amenities: ['Кондиціонер'],
  active: true,
};

export async function createHotel(ctx: TestContext, token: string, overrides: Partial<typeof HOTEL> = {}) {
  const response = await call(ctx, 'POST', '/admin/hotels', { token, body: { ...HOTEL, ...overrides } });
  if (response.status !== 201) throw new Error(`Hotel creation failed: ${response.text}`);
  return response.json as { id: number };
}

export async function createRoom(ctx: TestContext, token: string, hotelId: number, overrides: Partial<typeof ROOM> = {}) {
  const response = await call(ctx, 'POST', `/admin/hotels/${hotelId}/rooms`, { token, body: { ...ROOM, ...overrides } });
  if (response.status !== 201) throw new Error(`Room creation failed: ${response.text}`);
  return response.json as { id: number; pricePerNight: number };
}

export async function createReceptionist(ctx: TestContext, admin: string, hotelId: number) {
  const email = uniqueEmail('desk');
  const created = await call(ctx, 'POST', '/admin/staff', {
    token: admin,
    body: { email, firstName: 'Ірина', lastName: 'Рецепція', role: 'receptionist', hotelId },
  });
  if (created.status !== 201) throw new Error(`Staff creation failed: ${created.text}`);
  const reset = await call(ctx, 'POST', '/auth/password/reset', {
    body: { email, code: codeFrom(ctx.mailer, email), password: PASSWORD, passwordConfirmation: PASSWORD },
  });
  if (reset.status !== 200) throw new Error(`Activation failed: ${reset.text}`);
  return { email, token: reset.json.token as string, id: created.json.id as number };
}

/** Dates relative to the hotel's today (the tests' hotels are in Kyiv). */
export function stayDates(ctx: TestContext, inDays: number, nights: number) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(ctx.now());
  const checkIn = addDays(today, inDays);
  return { checkIn, checkOut: addDays(checkIn, nights) };
}

/** A tiny valid PNG image. */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
  'base64',
);
