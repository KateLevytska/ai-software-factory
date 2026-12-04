import type { APIRequestContext, APIResponse } from '@playwright/test';
import { hasStatus, HttpStatus } from './http.ts';
import { PRODUCT_CONFIG } from './product.ts';
import { listCodeEmails, readRegistrationCode } from './registration.ts';
import type { SentEmail } from './registration.ts';

export const RESET_CODE_KIND = 'PASSWORD_RESET_CODE';

export interface PasswordResetBody {
  email: string;
  code: string;
  password: string;
}

/** A code of the right length that no reset ever issued. */
export function buildUnissuedCode(): string {
  return '0'.repeat(PRODUCT_CONFIG.accounts.confirmationCodeDigits);
}

/** POST /auth/password-resets with any body, answered as it is. */
export async function sendPasswordResetRequest(
  api: APIRequestContext,
  data: object
): Promise<APIResponse> {
  return api.post('auth/password-resets', { data });
}

/** POST /auth/password-resets/confirm with any body, answered as it is. */
export async function sendPasswordReset(
  api: APIRequestContext,
  data: Partial<PasswordResetBody>
): Promise<APIResponse> {
  return api.post('auth/password-resets/confirm', { data });
}

/** The reset-code e-mails the stub mailer wrote to an address, newest first. */
export async function listPasswordResetEmails(
  api: APIRequestContext,
  to: string
): Promise<SentEmail[]> {
  return listCodeEmails(api, to, RESET_CODE_KIND);
}

/** Asks for a reset code, checks it was accepted (204) and returns the code the mailer wrote. */
export async function createResetCode(api: APIRequestContext, email: string): Promise<string> {
  const response = await sendPasswordResetRequest(api, { email });
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(
      `POST /auth/password-resets answered ${response.status()}: ${await response.text()}`
    );
  return readPasswordResetCode(api, email);
}

/** The code of the newest reset e-mail sent to an address, without asking for one; throws when none was sent. */
export function readPasswordResetCode(api: APIRequestContext, to: string): Promise<string> {
  return readRegistrationCode(api, to, RESET_CODE_KIND);
}

/** Asks for a code and sets a new password with it, checks it was accepted (204) and returns the code used. */
export async function resetPassword(
  api: APIRequestContext,
  email: string,
  password: string
): Promise<string> {
  const code = await createResetCode(api, email);
  const response = await sendPasswordReset(api, { email, code, password });
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(
      `POST /auth/password-resets/confirm answered ${response.status()}: ${await response.text()}`
    );
  return code;
}
