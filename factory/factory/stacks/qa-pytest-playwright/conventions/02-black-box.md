# QA-BOX — Black box

[← QA-STRUCT](01-structure.md) · [Index](README.md) · [QA-TRACE →](03-traceability.md)

Stack `qa-pytest-playwright` · 4 rules (3 auto, 1 review). Legend and terms: [Index](README.md#legend).

### QA-BOX-01 · auto

Tests import nothing from the product: no `app.` / `backend` modules in API tests, nothing from `frontend/` or `src/app` in browser tests. QA sees what a client sees.

### QA-BOX-02 · auto

No direct database access (`sqlalchemy`, `psycopg`, `asyncpg`, `pg`). State is created and read through the public API or a documented seed endpoint.

### QA-BOX-03 · auto

No hard-coded addresses, identifiers or credentials: URLs come from `API_URL` / `baseURL`, users are registered by the test, passwords are generated.

- **Fixed:** the reference defaulted to the URL of a deployed environment, to fixed passwords and to a location id that had to exist there.

### QA-BOX-04 · review

Test data is created through the same operations a user or staff member would use, so a test also proves those operations work.
