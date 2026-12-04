import { describe, it, expect } from 'vitest';
import { GuestKind } from '@shared/api/generated/api-models';
import { buildNewBookingModel } from '../testing/build-new-booking-model';
import { buildDeskCreateRequest } from './build-desk-create-request.util';

describe('buildDeskCreateRequest', () => {
  it('F-32 AC-1: a visitor is sent with the trimmed name and phone and no e-mail @BKG-DESK-001', () => {
    const request = buildDeskCreateRequest(
      buildNewBookingModel({ firstName: ' Марія ', lastName: 'Шевченко ', phone: ' +380501112233' })
    );
    expect(request).toEqual({
      roomId: 'r-1',
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      guests: 2,
      visitor: { firstName: 'Марія', lastName: 'Шевченко', phone: '+380501112233' },
    });
    expect(request).not.toHaveProperty('email');
  });

  it('F-32 AC-1: a customer is sent with the trimmed e-mail and no visitor @BKG-DESK-001', () => {
    const request = buildDeskCreateRequest(
      buildNewBookingModel({ kind: GuestKind.Customer, email: ' olena@mail.com ' })
    );
    expect(request).toMatchObject({ email: 'olena@mail.com' });
    expect(request).not.toHaveProperty('visitor');
  });

  it('F-32 AC-1: without a stay or a room nothing is sent', () => {
    expect(buildDeskCreateRequest(buildNewBookingModel({ stay: null }))).toBeNull();
    expect(buildDeskCreateRequest(buildNewBookingModel({ roomId: null }))).toBeNull();
  });
});
