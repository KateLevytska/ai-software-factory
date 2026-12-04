import { AccountRole, createTestUser, readSession, type Made } from '../accounts.ts';
import { test as base } from '../fixtures.ts';

export interface PhotoUploader {
  token: string;
  made: Made;
}

/**
 * `admin`: a new admin (test support) as the one who uploads, with the `made` of the test: the
 * photos it stores are registered in `made.photoIds` and the one cleanup after the test removes
 * them with the users (QA-DATA-07).
 */
export const test = base.extend<{ admin: PhotoUploader }>({
  admin: async ({ api, made }, use) => {
    const user = await createTestUser(api, made, { role: AccountRole.Admin });
    await use({ token: readSession(user).accessToken, made });
  },
});
