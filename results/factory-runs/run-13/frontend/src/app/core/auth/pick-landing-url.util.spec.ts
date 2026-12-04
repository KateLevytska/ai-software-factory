import { describe, it, expect } from 'vitest';
import { UserRole } from '@core/auth/user-role.enum';
import { pickLandingUrl } from './pick-landing-url.util';

describe('pickLandingUrl', () => {
  it('F-14 AC-1: leads each role to its own area when there is no return path', () => {
    expect(pickLandingUrl(undefined, UserRole.Customer)).toBe('/profile');
    expect(pickLandingUrl(undefined, UserRole.Receptionist)).toBe('/reception');
    expect(pickLandingUrl(undefined, UserRole.Admin)).toBe('/admin/hotels');
  });

  it('F-14 AC-1: leads to the return path of this app, with its query', () => {
    expect(pickLandingUrl('/hotels/h-1?checkIn=2026-12-12', UserRole.Customer)).toBe(
      '/hotels/h-1?checkIn=2026-12-12'
    );
  });

  it('F-14 AC-1: never leads away from the app or back to the sign-in page', () => {
    for (const returnUrl of ['https://evil.example', '//evil.example', '/\\evil.example', '', 'x'])
      expect(pickLandingUrl(returnUrl, UserRole.Admin)).toBe('/admin/hotels');
    expect(pickLandingUrl('/login?returnUrl=%2Fprofile', UserRole.Customer)).toBe('/profile');
  });
});
