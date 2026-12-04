# QA-BOX — Black box

[← QA-STRUCT](01-structure.md) · [Index](README.md) · [QA-TRACE →](03-traceability.md)

Stack `qa-playwright` · 4 rules (3 auto, 1 review). Legend and terms: [Index](README.md#legend).

### QA-BOX-01 · auto

Tests import nothing from the product: no module from `backend/`, `frontend/` or their `src/`. QA sees what a client sees, even when both are TypeScript.

### QA-BOX-02 · auto

No direct database access (`pg`, `postgres`, `kysely`, ORMs). State is created and read through the public API or a documented test-support endpoint.

### QA-BOX-03 · auto

No hard-coded addresses, identifiers or credentials: URLs come from `API_URL` / `BASE_URL` through `baseURL`, users are registered by the test, secrets are generated.

- **Fixed:** the reference defaulted to the URL of a deployed environment, to fixed passwords and to a location id that had to exist there.

### QA-BOX-04 · review

Test data is created through the same operations a user or staff member would use, so a test also proves those operations work.
