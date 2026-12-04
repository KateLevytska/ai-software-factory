import { describe, it, expect } from 'vitest';
import type { BookingPage } from '@shared/api/generated/api-models';
import { BookingsMocks } from './bookings.mocks';

describe('BookingsMocks', () => {
  it('F-25 AC-1: answers the list with the contract’s fields and a page that counts its bookings', () => {
    const { status, body } = BookingsMocks['GET /bookings']!({ body: null });
    const list = body as BookingPage;
    expect(status).toBe(200);
    expect(list.total).toBe(list.items.length);
    expect(list.items[0]).toMatchObject({ nights: 3, rejectionReason: null });
    expect(list.items[0]?.hotel.timeZone).toBe('Europe/Kyiv');
  });
});
