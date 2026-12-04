import { describe, it, expect } from 'vitest';
import { describeNewBookingRefusals } from './describe-new-booking-refusals.util';

const CUSTOMER = { roomId: 'r-1', checkIn: '2026-12-20', checkOut: '2026-12-22', guests: 2 };

describe('describeNewBookingRefusals', () => {
  it("F-32 AC-2: an e-mail without an account says so with that e-mail, in the app's words", () => {
    const refusals = describeNewBookingRefusals(
      { email: 'must be a known customer' },
      { ...CUSTOMER, email: 'olena@mail.com' }
    );
    expect(refusals.email?.sentValue).toBe('olena@mail.com');
    expect(refusals.email?.error.message).toContain('olena@mail.com');
    expect(refusals.email?.error.message).not.toContain('must be a known customer');
  });

  it("F-32 AC-2: a visitor's name or phone the server refused is named at its own field", () => {
    const refusals = describeNewBookingRefusals(
      { 'visitor.phone': 'bad' },
      { ...CUSTOMER, visitor: { firstName: 'Марія', lastName: 'Шевченко', phone: '+1' } }
    );
    expect(Object.keys(refusals)).toEqual(['phone']);
    expect(refusals.phone?.sentValue).toBe('+1');
    expect(refusals.phone?.error.message).toBe('Телефон у форматі +380XXXXXXXXX');
  });

  it('F-32 AC-2: nothing sent or nothing named refuses no field', () => {
    expect(describeNewBookingRefusals({ email: 'x' }, null)).toEqual({});
    expect(describeNewBookingRefusals({ guests: 'x' }, { ...CUSTOMER, email: 'a@b.ua' })).toEqual(
      {}
    );
  });
});
