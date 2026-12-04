# BE-SEC — Security and ownership

[← BE-ERR](05-errors.md) · [Index](README.md) · [BE-TEST →](07-testing.md)

Stack `fastify-postgres` · 5 rules (3 auto, 2 review). Legend and terms: [Index](README.md#legend).

### BE-SEC-01 · auto

No credentials in code: no connection strings with a password, no literal secret, token or API key. Values come from the config.

### BE-SEC-02 · review

Ownership is part of the query: a repository method that reads or changes owned data takes the principal and filters by it (`where('owner_id', '=', principal.id)`), so another user's row is never loaded. Not found and not yours both return 404 to owners.

- **Fixed:** the reference's customer update fell back to a lookup by id without the user filter.

### BE-SEC-03 · auto

Only `src/core/config.ts` reads `process.env`; everything else receives the config.

### BE-SEC-04 · review

Roles are checked by a `preHandler` declared on the route (`preHandler: requireRole(Role.Receptionist)`, members of the `Role` enum, BE-CQ-01), not by `if` statements inside handlers.

A shared sign-in endpoint authenticates credentials and derives the role from the stored account. It does not require or trust a role/portal supplied by the client and must not reject valid credentials merely because a person used a different role's login page. Return the authenticated account's role with the session. Every protected operation authorizes the authenticated principal independently of frontend routing or visibility.

### BE-SEC-05 · auto

The mechanical part of BE-SEC-04, checked: a `routes.ts` never compares a role (`principal.role === Role.Admin`, `role !== …`); the route declares `preHandler: requireRole(…)` instead.
