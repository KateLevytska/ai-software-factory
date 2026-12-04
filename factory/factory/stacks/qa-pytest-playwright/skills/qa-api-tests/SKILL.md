---
name: qa-api-tests
description: Shows how the QA Agent writes black-box API tests on the qa-pytest-playwright stack - async httpx client on API_URL, users and data created through the API, status and problem-details assertions, rule markers and parallel-request races. Use when a QA task verifies server behaviour.
---

# API acceptance tests

Rules: QA-BOX-01 … QA-BOX-03, QA-TRACE-01, QA-TRACE-02, QA-DATA-01, QA-DATA-03, QA-API-01 … QA-API-03.

## Fixtures (`api/conftest.py`)

- `client`: `httpx.AsyncClient(base_url=os.environ["API_URL"])`. No URL in code (QA-BOX-03).
- `customer_token`, `receptionist_token`: register a fresh user through the public API with a generated e-mail and secret; never a shared account.
- Data factories in `api/_factories.py` create rooms or bookings through the API with unique values (QA-DATA-02).
- Dates from `api/_dates.py`: computed from today in the location zone (QA-DATA-03).

## A test

```python
@pytest.mark.rule("BKG-INV-001")
async def test_b02_ac2_overlapping_stay_is_rejected(client, customer_token, free_room):
    headers = {"Authorization": f"Bearer {customer_token}"}
    first, second = stay("Europe/Kyiv", 30, 3), stay("Europe/Kyiv", 32, 2)
    created = await client.post("/bookings", json=booking(free_room, *first), headers=headers)
    assert created.status_code == 201

    response = await client.post("/bookings", json=booking(free_room, *second), headers=headers)

    assert response.status_code == 409
    assert response.json()["rule"] == "BKG-INV-001"
```

- Assert the status **and** the part of the body the AC is about (QA-API-01, QA-API-02).
- Mark the domain rule (QA-TRACE-02); register the `rule` marker in `pyproject.toml`.

## Races

```python
responses = await asyncio.gather(*(client.post("/bookings", json=body, headers=headers) for _ in range(5)))
assert sorted(r.status_code for r in responses) == [201, 409, 409, 409, 409]
```

Real parallel requests, not a loop (QA-API-03). If more than one succeeds, that is a defect of the task that owns the write path.

## Don't

Import product code, touch the database, sleep, or hard-code ids that only exist in one environment (QA-BOX-01, QA-BOX-02, QA-DATA-01).
