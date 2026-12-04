# BE-TEST — Tests

[← BE-SEC](06-security.md) · [Index](README.md) · [BE-CODE →](08-code-hygiene.md)

Stack `fastapi-postgres` · 6 rules (4 auto, 2 review). Legend and terms: [Index](README.md#legend).

### BE-TEST-01 · auto

Every feature with a `service.py` has tests in `tests/features/<feature>/` (`test_*.py`).

### BE-TEST-02 · auto

A test that verifies a domain rule carries its id: `@pytest.mark.rule("BKG-INV-001")`. Test names start with the AC id they prove: `test_ac2_overlapping_stay_is_rejected`. The `ac-trace` and `domain-trace` gates read both. The `rule` marker is registered in `pyproject.toml` when the backend is created; the agent never registers it (the file is protected).

### BE-TEST-03 · review

Every invariant that must hold under concurrency has a test that sends competing requests at the same time (`asyncio.gather`) and asserts that exactly one succeeds.

### BE-TEST-04 · auto

Line coverage of every changed file under `app/` is at least `qualityGates.coverageNewFiles` (gate `coverage-new-files`).

### BE-TEST-05 · review

Tests run against PostgreSQL (`TEST_DATABASE_URL`), each test in its own transaction that is rolled back. SQLite is not a substitute: constraints and time zones behave differently.

### BE-TEST-06 · auto

Tests never wait on the wall clock (`time.sleep`, `asyncio.sleep` with a delay); they fix time through the `Clock` dependency.
