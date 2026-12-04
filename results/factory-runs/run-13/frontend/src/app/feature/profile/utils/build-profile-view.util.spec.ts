import { describe, it, expect } from 'vitest';
import { Role } from '@shared/api/generated/api-models';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import type { ProfileViewModel } from '@shared/models/profile.model';
import { PROFILE_TEXT } from '../models/profile.constants';
import { buildProfileView } from './build-profile-view.util';

const CUSTOMER: ProfileViewModel = {
  id: 'u-1',
  role: Role.Customer,
  firstName: 'Олена',
  lastName: 'Іваненко',
  email: 'olena@mail.com',
  emailConfirmed: true,
  phone: '+380501234567',
  photo: null,
};

describe('buildProfileView', () => {
  it('F-23 AC-1: names the person with the role in words, the initials, and the form values', () => {
    expect(buildProfileView(CUSTOMER)).toMatchObject({
      fullName: 'Олена Іваненко',
      roleLabel: 'Клієнт',
      initials: 'ОІ',
      email: 'olena@mail.com',
      formValue: { firstName: 'Олена', lastName: 'Іваненко', phone: '+380501234567' },
    });
  });

  it('F-23 AC-1: tells whether the e-mail is confirmed in words and in a different badge', () => {
    expect(buildProfileView(CUSTOMER)).toMatchObject({
      emailStateText: PROFILE_TEXT.emailConfirmed,
      emailStateVariant: BadgeVariant.Success,
    });
    expect(buildProfileView({ ...CUSTOMER, emailConfirmed: false })).toMatchObject({
      emailStateText: PROFILE_TEXT.emailNotConfirmed,
      emailStateVariant: BadgeVariant.Default,
    });
  });

  it('F-23 AC-1: opens the form with an empty phone when there is none, and speaks of bookings only to a customer', () => {
    const staff = buildProfileView({ ...CUSTOMER, role: Role.Receptionist, phone: null });
    expect(staff.formValue.phone).toBe('');
    expect(staff.lead).toBe(PROFILE_TEXT.staffLead);
    expect(staff.roleLabel).toBe('Рецепціоніст');
    expect(buildProfileView(CUSTOMER).lead).toBe(PROFILE_TEXT.lead);
  });
});
