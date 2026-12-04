import { describe, it, expect } from 'vitest';
import { isSameProfileForm } from './is-same-profile-form.util';

const VALUES = { firstName: 'Олена', lastName: 'Іваненко', phone: '' };

describe('isSameProfileForm', () => {
  it('F-23 AC-2: treats a new object of the same values as the same', () => {
    expect(isSameProfileForm(VALUES, { ...VALUES })).toBe(true);
  });

  it('F-23 AC-2: tells a changed name or phone', () => {
    expect(isSameProfileForm(VALUES, { ...VALUES, phone: '+380501234567' })).toBe(false);
    expect(isSameProfileForm(VALUES, { ...VALUES, firstName: 'Марія' })).toBe(false);
    expect(isSameProfileForm(VALUES, undefined)).toBe(false);
  });
});
