# BE-SEC — Security and ownership

[← BE-ERR](05-errors.md) · [Index](README.md) · [BE-TEST →](07-testing.md)

Stack `fastapi-postgres` · 4 rules (2 auto, 2 review). Legend and terms: [Index](README.md#legend).

### BE-SEC-01 · auto

No credentials in code: no connection strings with a password, no literal `SECRET_KEY`, token or API key. Values come from `Settings`.

### BE-SEC-02 · review

Ownership is part of the query: a repository method that reads or changes owned data takes the principal and filters by it (`WHERE owner_id = :principal`), so another user's row is never loaded. Not found and not yours both return 404 to owners.

- **Fixed:** the reference's customer update fell back to a lookup by id without the user filter.

### BE-SEC-03 · auto

Only `core/config.py` reads the environment (`os.environ`, `os.getenv`); everything else receives `Settings`.

### BE-SEC-04 · review

Roles are checked by a dependency (`Depends(require_role(Role.RECEPTIONIST))`) declared on the route, not by `if` statements inside handlers.
