---
name: tpl-role-guard
description: Scaffolds the authentication foundation once per project - UserRole enum, SessionService with single-flight token refresh, and roleGuard, authGuard and guestGuard with tests. Use when a project first needs sign-in state, role checks or protected routes.
---

# Roles, session and guards

Rules: FE-AUTH-01 … FE-AUTH-04, FE-HTTP-03.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-role-guard --values CUSTOMER,RECEPTIONIST,ADMIN --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-role-guard"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- No `--name`. `--values`: at least two roles, exactly the values of the contract's `Role` (`shared/api/generated/api-models.ts`). Not signed in is a state of the session, not a role: no `GUEST`.
- When the generated models have `Role`, replace the body of `user-role.enum.ts` with `export { Role as UserRole } from '@shared/api/generated/api-models';` in the same task: one definition (FE-AUTH-01, FE-CQ-17).

## Creates

```
core/auth/
  user-role.enum.ts                 UserRole { Customer = 'CUSTOMER', … } (a re-export of the generated Role when there is one)
  session.model.ts                  SessionState, SessionUser, RefreshResponse
  auth-endpoint.enum.ts                 AuthEndpoint.Refresh
  session-service/session-service.ts(+spec)   start, hasRole, hasAnyRole, refreshAccessToken (shared), signOut
  role.guard.ts(+spec)              roleGuard(...roles), authGuard, guestGuard
```

## Requires

`core/routing/app-route.enum.ts` with `login` and `home`, and `src/environments/environment.ts`.

## After scaffolding

1. Align `AuthEndpoint` with the ApiContract and call `SessionService.start(...)` after sign-in.
2. Protect routes with `roleGuard(UserRole.X)` / `authGuard`; put `guestGuard` on login and registration.
3. Run `tpl-interceptor --variant standard` next. Session persistence (e.g. across reloads) is a product decision; if needed it is added inside `SessionService` only (FE-AUTH-04).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
