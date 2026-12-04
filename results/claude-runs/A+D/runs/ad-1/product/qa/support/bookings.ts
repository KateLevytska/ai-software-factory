// Bookings a test needs before the step it checks, made through the public API as a customer does.
import type { APIRequestContext } from '@playwright/test';
import { buildAuthHeader, readSuccess, type TestAccount } from './accounts.ts';
import type { Stay } from './dates.ts';

/** The contract's booking states. */
export enum BookingStatus {
  Requested = 'REQUESTED',
  Confirmed = 'CONFIRMED',
  NeedsCall = 'NEEDS_CALL',
  Rejected = 'REJECTED',
  Cancelled = 'CANCELLED',
}

export interface TestBooking {
  readonly id: string;
  readonly status: BookingStatus;
  readonly roomId: string;
}

/** A phone of the product's format, given when booking. */
export const TEST_PHONE = '+380671234567';

/** A customer's booking of a room for a stay (a phone given, should the account have none). */
export async function createBooking(
  api: APIRequestContext,
  customer: TestAccount,
  options: { roomId: string; stay: Stay; guests?: number }
): Promise<TestBooking> {
  const response = await api.post('bookings', {
    headers: buildAuthHeader(customer),
    data: {
      roomId: options.roomId,
      ...options.stay,
      guests: options.guests ?? 1,
      phone: TEST_PHONE,
    },
  });
  return readSuccess<TestBooking>(response, 'booking');
}
