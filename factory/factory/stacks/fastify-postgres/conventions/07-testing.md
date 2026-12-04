# BE-TEST — Tests

[← BE-SEC](06-security.md) · [Index](README.md) · [BE-CODE →](08-code-hygiene.md)

Stack `fastify-postgres` · 6 rules (4 auto, 2 review). Legend and terms: [Index](README.md#legend).

### BE-TEST-01 · auto

Every feature with a `service.ts` has tests in `test/features/<feature>/` (`*.test.ts`).

### BE-TEST-02 · auto

A test title has the one format of skill `ac-traceability`: the task and the AC it proves, then the domain rule it verifies as a tag — `it('B-02 AC-2: an overlapping stay is rejected @BKG-INV-001', …)`. The `ac-trace` and `domain-trace` gates read both.

### BE-TEST-03 · review

Every invariant that must hold under concurrency has a test that sends competing requests at the same time (`Promise.all`) and asserts that exactly one succeeds.

### BE-TEST-04 · auto

Line coverage of every changed file under `src/` is at least `qualityGates.coverageNewFiles` (gate `coverage-new-files`).

### BE-TEST-05 · review

Tests run against PostgreSQL (`TEST_DATABASE_URL`), never an in-memory substitute: constraints and time zones behave differently. Each test creates its own rows and does not depend on others.

### BE-TEST-06 · auto

Tests never wait on the wall clock (`setTimeout`, sleeps); they fix time through the `Clock`.
