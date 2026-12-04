// FE-CQ-01: a closed set of identifiers as an object `as const` (run-3, T-01).
export const ACCOUNT_ROUTES = {
  profile: 'account',
  bookings: 'account/bookings',
} as const;

// FE-CQ-02: a switch that only maps a value to data (run-3, T-01 header).
export function areaOf(role: string) {
  switch (role) {
    case 'CUSTOMER':
      return { path: '/account', label: 'Account' };
    case 'ADMIN':
      return { path: '/admin', label: 'Admin' };
    default:
      return null;
  }
}
