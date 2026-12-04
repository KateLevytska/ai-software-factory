// The e-mails the product's stub sent, read through test support.
import type { APIRequestContext } from '@playwright/test';
import { readSuccess } from './accounts.ts';
import { PRODUCT_CONFIG } from './product.ts';

interface Mail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

const CODE = new RegExp(`\\b\\d{${PRODUCT_CONFIG.accounts.confirmationCodeDigits}}\\b`);

/** The e-mails sent to an address, newest first. */
export async function readMails(api: APIRequestContext, email: string): Promise<Mail[]> {
  const response = await api.get('test/mails', { params: { to: email } });
  return (await readSuccess<{ items: Mail[] }>(response, 'mails')).items;
}

/** The code of the latest e-mail with one sent to an address. */
export async function readLatestCode(api: APIRequestContext, email: string): Promise<string> {
  const mails = await readMails(api, email);
  const code = mails.map(mail => CODE.exec(mail.text)?.[0]).find(Boolean);
  if (!code) throw new Error(`no code was sent to ${email}`);
  return code;
}

/** Lets the outbox deliver the events written so far (notifications and e-mails). */
export async function runOutboxRound(api: APIRequestContext): Promise<void> {
  await readSuccess<{ processed: number }>(await api.post('test/outbox'), 'outbox');
}
