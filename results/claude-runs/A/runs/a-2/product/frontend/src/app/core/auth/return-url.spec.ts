import { safeReturnUrl } from './return-url';

describe('the return address after sign-in', () => {
  it("keeps a path within the role's area", () => {
    expect(safeReturnUrl('/hotels/3?checkIn=2026-12-20&room=4&book=1', 'customer')).toBe('/hotels/3?checkIn=2026-12-20&room=4&book=1');
    expect(safeReturnUrl('/desk?booking=5', 'receptionist')).toBe('/desk?booking=5');
  });

  it('drops other areas and other sites', () => {
    expect(safeReturnUrl('/admin/staff', 'customer')).toBeNull();
    expect(safeReturnUrl('/hotels/3', 'admin')).toBeNull();
    expect(safeReturnUrl('//evil.example.com', 'customer')).toBeNull();
    expect(safeReturnUrl('https://evil.example.com', 'customer')).toBeNull();
  });
});
