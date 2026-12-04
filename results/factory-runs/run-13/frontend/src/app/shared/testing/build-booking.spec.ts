import { describe, it, expect } from 'vitest';
import { BookingStatus } from '@shared/api/generated/api-models';
import { buildBooking } from './build-booking';

describe('buildBooking', () => {
  it('F-25 AC-1: builds a confirmed booking whose fields a test overrides one by one', () => {
    const booking = buildBooking({ id: 'b-5', status: BookingStatus.Cancelled });
    expect(booking).toMatchObject({ id: 'b-5', status: BookingStatus.Cancelled, nights: 3 });
    expect(buildBooking().status).toBe(BookingStatus.Confirmed);
  });
});
