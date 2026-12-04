import { mergeTests } from '@playwright/test';
import type { APIResponse } from '@playwright/test';
import { buildInstantAfterSeconds, readNowInstant } from '../support/dates.ts';
import { test as base, expect } from '../support/fixtures.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import type { TestClockControl } from '../support/fixtures/clock.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { CODE_VALIDITY_SECONDS } from '../support/registration.ts';
import {
  buildInvitationAcceptance,
  createInvitedStaff,
  sendInvitationAcceptance,
} from '../support/staff.ts';
import type { StaffDesk } from '../support/staff.ts';
import type { APIRequestContext } from '@playwright/test';

// One file, one worker: these tests move the product's clock, and a code another worker's test is
// using would expire under it.
const test = mergeTests(base, hotels, clockFixture);

/**
 * Fixes the product's clock at one instant, invites a member there, moves the clock `afterSeconds`
 * later and sends the acceptance with the right code.
 */
async function acceptAfterSeconds(
  fixtures: { api: APIRequestContext; desk: StaffDesk; clock: TestClockControl },
  afterSeconds: number
): Promise<APIResponse> {
  const { api, desk, clock } = fixtures;
  const sentAt = readNowInstant();
  await clock.setNow(sentAt);
  const member = await createInvitedStaff(api, desk);
  const data = await buildInvitationAcceptance(api, member.email);
  await clock.setNow(buildInstantAfterSeconds(sentAt, afterSeconds));
  return sendInvitationAcceptance(api, data);
}

test('B-24 AC-3: a code entered exactly 15 minutes after the invitation is accepted', async ({
  api,
  desk,
  clock,
}) => {
  const response = await acceptAfterSeconds({ api, desk, clock }, CODE_VALIDITY_SECONDS);

  expect(response.status()).toBe(HttpStatus.Ok);
});

test('B-24 AC-3: a code entered 15 minutes and a second after the invitation is answered 422 at code', async ({
  api,
  desk,
  clock,
}) => {
  const response = await acceptAfterSeconds({ api, desk, clock }, CODE_VALIDITY_SECONDS + 1);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});
