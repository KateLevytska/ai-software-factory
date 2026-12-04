---
name: fe-guards-roles
description: Defines role-based access on this stack - one UserRole enum, functional authGuard, guestGuard and roleGuard factories in core/auth, and role checks in templates through the session service. Use when protecting a route or showing UI by role.
---

# Roles and guards

Rules: FE-AUTH-01 … FE-AUTH-04, FE-ROUTE-02.

## UserRole (`core/auth/user-role.enum.ts`)

```ts
// The contract has a Role enum: one definition, the generated one (FE-AUTH-01, FE-CQ-17).
export { Role as UserRole } from '@shared/api/generated/api-models';
```

When the contract names no `Role` (a product without accounts yet), `tpl-role-guard` lists the members itself, exactly the backend's role strings. A visitor who is not signed in is a state of the session (`session.isSignedIn()` false), not a role. Roles are never compared as string literals (FE-AUTH-01).

## Guards (`core/auth/role.guard.ts`)

```ts
/** Allows the route when the signed-in user has one of `roles`. */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return () => {
    const session = inject(SessionService);
    const router = inject(Router);
    if (!session.isSignedIn()) return router.createUrlTree(['/', AppRoute.Login]);
    return session.hasAnyRole(roles) ? true : router.createUrlTree(['/']);
  };
}
```

- One factory for all roles; `authGuard` (any signed-in user) and `guestGuard` (only signed-out, for login/register) follow the same shape (FE-AUTH-02). The reference had three copied class guards.
- Guards return `true` or a `UrlTree` built from `AppRoute` (FE-AUTH-03).
- If the session must be restored first (page reload), the guard awaits `session.ready()` instead of re-implementing the fetch.

## Role-based UI

```html
@if (session.hasRole(UserRole.Admin)) {
  <a [routerLink]="['/', routes.reports]">{{ text.reports }}</a>
}
```

`SessionService` (in `core/auth/`) owns tokens, the current user and role signals; only it touches storage (FE-AUTH-04). Hiding a button is UX, not security: the backend enforces access.

## Tests

Each guard spec covers: signed out → login `UrlTree`; wrong role → home `UrlTree`; right role → `true`.
