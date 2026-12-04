---
name: be-testing-pytest
description: Shows how backend tests are written on the fastapi-postgres stack - pytest with an async HTTP client against PostgreSQL, rolled-back transactions, a fixed clock, AC-named tests, rule markers and race tests. Use in every backend task.
---

# Tests with pytest

Rules: BE-TEST-01 … BE-TEST-06. Gates: `tests`, `coverage-new-files`, `ac-trace`, `domain-trace`.

## Layout

`tests/features/<feature>/test_<topic>.py`, one folder per feature that has a service (BE-TEST-01). Shared fixtures in `tests/conftest.py`: the app with overridden dependencies, an `httpx.AsyncClient` on `ASGITransport`, a session bound to a transaction that is rolled back after each test, and a `FixedClock` (BE-TEST-05, BE-TEST-06).

## Naming and markers

```python
import asyncio

import pytest


@pytest.mark.rule("BKG-INV-001")
async def test_ac2_overlapping_stay_is_rejected(client: AsyncClient, room: Room, customer_token: str) -> None:
    await book(client, customer_token, room.id, "2027-03-10", "2027-03-13")
    response = await book(client, customer_token, room.id, "2027-03-12", "2027-03-14")
    assert response.status_code == 409
    assert response.json()["rule"] == "BKG-INV-001"


@pytest.mark.rule("BKG-INV-001")
async def test_ac2_parallel_requests_book_once(client: AsyncClient, room: Room, customer_token: str) -> None:
    results = await asyncio.gather(
        *(book(client, customer_token, room.id, "2027-04-01", "2027-04-03") for _ in range(2))
    )
    assert sorted(r.status_code for r in results) == [201, 409]
```

- The test name starts with the AC id (`test_ac2_…`); the marker names the domain rule (BE-TEST-02). The marker is already registered: the backend is created with `markers = ["rule(id): domain rule verified by the test"]` in `pyproject.toml`, and `pyproject.toml` is protected (`stack.yaml → scope.protected`) — never edit it. If pytest still reports an unknown `rule` marker, the project setup is wrong: report it in `checkDefects`, do not work around it.
- Every invariant that must hold under concurrency gets a race test (BE-TEST-03).
- Domain scenarios from `invariants.md` are the minimum: each listed case is one assertion.

## Coverage

`uv run pytest --cov=app` must give at least the stack threshold for every file you changed (BE-TEST-04). Cover error branches through the API, not by calling private helpers.
