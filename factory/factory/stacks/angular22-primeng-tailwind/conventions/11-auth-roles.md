# FE-AUTH — Roles and guards

[← FE-ROUTE](10-routing.md) · [Index](README.md) · [FE-TW →](12-tailwind.md)

Stack `angular22-primeng-tailwind` · 4 rules (2 auto, 2 review). Legend and terms: [Index](README.md#legend).

### FE-AUTH-01 · auto

One role enum: the generated `Role` of the API models when the contract has one — `core/auth/user-role.enum.ts` then only re-exports it (`export { Role as UserRole } from '@shared/api/generated/api-models'`), never a copy of its values (FE-CQ-17); `tpl-role-guard` lists the members itself only for a contract without `Role`. A visitor who is not signed in is a state of the session, not a role. Roles are never compared as string literals.

- **Fixed:** 26 string comparisons.

### FE-AUTH-02 · auto

One functional guard factory `roleGuard(...roles: UserRole[]): CanActivateFn` (+ `authGuard`, `guestGuard`).

- **Fixed:** three near-identical class guards (`AdminGuard`, `WaiterGuard`, `CustomerGuard`).

### FE-AUTH-03 · review

Guards return `UrlTree` redirects built from `AppRoute` (`router.createUrlTree(['/', AppRoute.Login])`).

### FE-AUTH-04 · review

Tokens are held by the session service in `core/auth/`; only it touches storage. UI visibility by role uses session signals (`hasRole`).

Use one shared login page for all roles (hotel-booking: `/login`). Sign-in sends credentials only, without a client-selected role or `portal`. The backend derives the role from the authenticated account and returns it with the session; the frontend uses that role for navigation and visibility. Role-specific landing pages and guards do not require role-specific login pages. Frontend guards never replace backend authorization. Follow current owner decisions when older generated artifacts still describe separate login portals.

- **Lint:** `localStorage` / `sessionStorage` outside `core/auth/` (`no-restricted-globals`); visibility by role is the reviewer's.

---

[← FE-ROUTE](10-routing.md) · [Index](README.md) · [FE-TW →](12-tailwind.md)
