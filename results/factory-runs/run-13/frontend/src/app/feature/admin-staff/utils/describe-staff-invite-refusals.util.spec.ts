import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { StaffRole } from '@shared/api/generated/api-models';
import { describeStaffInviteRefusals } from './describe-staff-invite-refusals.util';

const SENT = { email: 'maria@mail.com', role: StaffRole.Receptionist, hotelIds: ['h-1'] };

function buildFailure(status: number, fieldErrors: Record<string, string> = {}): AppError {
  return {
    status,
    message: 'x',
    rule: null,
    fieldErrors,
    attemptsLeft: null,
    retryAfterSeconds: null,
  };
}

describe('describeStaffInviteRefusals', () => {
  it('F-36 AC-2: an e-mail that has an account shows the reason at the e-mail, with the value sent @BKG-STAFF-001', () => {
    const refusals = describeStaffInviteRefusals(buildFailure(409, { email: 'exists' }), SENT);
    expect(refusals.email?.sentValue).toBe('maria@mail.com');
    expect(refusals.email?.error.message).toBe('Для цієї адреси вже є акаунт');
  });

  it('F-36 AC-2: a 422 on the hotels shows the hotel reason at the hotel field @BKG-STAFF-001', () => {
    const refusals = describeStaffInviteRefusals(buildFailure(422, { hotelIds: 'x' }), SENT);
    expect(refusals.hotelIds?.sentValue).toBe('h-1');
    expect(refusals.hotelIds?.error.message).toBe('Оберіть готель для рецепціоніста');
  });

  it('F-36 AC-2: nothing is refused while nothing was sent or the failure names no field', () => {
    expect(describeStaffInviteRefusals(null, null)).toEqual({});
    expect(describeStaffInviteRefusals(buildFailure(500), SENT)).toEqual({});
  });
});
