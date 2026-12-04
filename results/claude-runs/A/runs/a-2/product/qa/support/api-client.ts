import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { request, type APIRequestContext, type APIResponse } from '@playwright/test';

export const API_URL = process.env.API_URL ?? 'http://localhost:3311';
export const ADMIN = {
  email: process.env.ADMIN_EMAIL ?? 'admin@yourchoice.ua',
  password: process.env.ADMIN_PASSWORD ?? 'Admin12345',
};
export const PASSWORD = 'Secret123';

const qaRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** The backend's mail stub writes every letter here as a JSON line. */
const MAIL_LOG = process.env.MAIL_LOG_FILE ?? path.join(qaRoot, '../backend/var/mail.log');

export async function apiContext(): Promise<APIRequestContext> {
  return request.newContext({ baseURL: API_URL });
}

export interface Call {
  status: number;
  // The tests read the answers loosely and check their shape with expect().
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: any;
  response: APIResponse;
}

/** One API call with an optional bearer token. */
export async function call(
  api: APIRequestContext,
  method: string,
  url: string,
  options: { token?: string; data?: unknown } = {},
): Promise<Call> {
  const response = await api.fetch(`/api${url}`, {
    method,
    headers: options.token ? { Authorization: `Bearer ${options.token}` } : {},
    ...(options.data !== undefined ? { data: options.data } : {}),
  });
  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  return { status: response.status(), json, response };
}

let counter = 0;
export function uniqueEmail(prefix = 'qa'): string {
  return `${prefix}.${Date.now()}.${process.pid}.${++counter}@qa-test.ua`;
}

export function uniqueName(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}${++counter}`;
}

/** The last code the mail stub sent to the address. */
export async function lastCode(email: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const lines = (await readFile(MAIL_LOG, 'utf8').catch(() => '')).trim().split('\n').filter(Boolean);
    const letter = lines
      .map((line) => JSON.parse(line) as { to: string; text: string })
      .filter((entry) => entry.to === email.toLowerCase())
      .at(-1);
    const code = letter?.text.match(/\b(\d{6})\b/)?.[1];
    if (code) return code;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`No code was sent to ${email}`);
}

/** The letters the mail stub sent to the address. */
export async function lettersTo(email: string): Promise<{ subject: string; text: string }[]> {
  const lines = (await readFile(MAIL_LOG, 'utf8').catch(() => '')).trim().split('\n').filter(Boolean);
  return lines.map((line) => JSON.parse(line)).filter((entry: { to: string }) => entry.to === email.toLowerCase());
}

export async function login(api: APIRequestContext, email: string, password: string): Promise<string> {
  const result = await call(api, 'POST', '/auth/login', { data: { email, password } });
  if (result.status !== 200) throw new Error(`Login of ${email} failed: ${JSON.stringify(result.json)}`);
  return result.json.token;
}

/** Dates relative to today in Kyiv (the QA hotels' time zone). */
export function stay(inDays: number, nights: number): { checkIn: string; checkOut: string } {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
  const shift = (date: string, days: number) =>
    new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const checkIn = shift(today, inDays);
  return { checkIn, checkOut: shift(checkIn, nights) };
}
