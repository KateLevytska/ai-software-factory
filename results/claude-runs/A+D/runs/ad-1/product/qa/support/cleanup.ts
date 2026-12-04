// What a test made, removed for good after it, also when it fails (QA-DATA-07).
import type { APIRequestContext } from '@playwright/test';

export interface Made {
  readonly userIds: string[];
  readonly hotelIds: string[];
}

/** An empty record of what a test makes. */
export function startMade(): Made {
  return { userIds: [], hotelIds: [] };
}

/** Removes the users and hotels a test made, with their bookings, through test support. */
export async function removeMade(api: APIRequestContext, made: Made): Promise<void> {
  if (!made.userIds.length && !made.hotelIds.length) return;
  const response = await api.post('test/cleanup', { data: made });
  if (!response.ok())
    throw new Error(`cleanup failed: ${response.status()} ${await response.text()}`);
}
