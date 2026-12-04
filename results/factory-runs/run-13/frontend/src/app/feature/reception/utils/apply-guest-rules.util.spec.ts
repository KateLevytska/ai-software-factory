import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { GuestKind } from '@shared/api/generated/api-models';
import { buildNewBookingModel } from '../testing/build-new-booking-model';
import type { NewBookingFormModel, NewBookingRefusals } from '../models/new-booking.model';
import { applyGuestRules } from './apply-guest-rules.util';

const CUSTOMER = { kind: GuestKind.Customer, firstName: '', lastName: '', phone: '' };

function buildForm(model: NewBookingFormModel, refusals: NewBookingRefusals = {}) {
  return TestBed.runInInjectionContext(() =>
    form(signal(model), path => applyGuestRules(path, () => refusals))
  );
}

describe('applyGuestRules', () => {
  it('F-32 AC-2: a visitor needs a valid name and phone, and no e-mail @BKG-DESK-001', () => {
    expect(buildForm(buildNewBookingModel()).phone().invalid()).toBe(false);
    expect(
      buildForm(buildNewBookingModel({ phone: '12' }))
        .phone()
        .invalid()
    ).toBe(true);
    expect(
      buildForm(buildNewBookingModel({ firstName: 'M4' }))
        .firstName()
        .invalid()
    ).toBe(true);
    expect(buildForm(buildNewBookingModel({ email: '' }))().invalid()).toBe(false);
  });

  it("F-32 AC-2: a customer needs an e-mail of the product's format and no name @BKG-AUTH-002", () => {
    const bad = buildNewBookingModel({ ...CUSTOMER, email: 'guest@hotel' });
    const good = buildNewBookingModel({ ...CUSTOMER, email: 'guest@hotel.ua' });
    expect(buildForm(bad).email().invalid()).toBe(true);
    expect(buildForm(good)().invalid()).toBe(false);
  });

  it("F-32 AC-2: the server's refusal of an e-mail holds only for the value that was sent @BKG-DESK-001", () => {
    const refusals = {
      email: { sentValue: 'olena@mail.com', error: { kind: 'customer-unknown', message: 'x' } },
    };
    const sent = buildNewBookingModel({ ...CUSTOMER, email: 'olena@mail.com' });
    const changed = buildNewBookingModel({ ...CUSTOMER, email: 'maria@mail.com' });
    expect(buildForm(sent, refusals).email().invalid()).toBe(true);
    expect(buildForm(changed, refusals).email().invalid()).toBe(false);
  });
});
