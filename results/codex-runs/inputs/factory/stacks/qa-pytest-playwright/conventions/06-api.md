# QA-API — API tests

[← QA-UI](05-ui.md) · [Index](README.md) · [QA-DEF →](07-defects.md)

Stack `qa-pytest-playwright` · 3 rules (1 auto, 2 review). Legend and terms: [Index](README.md#legend).

### QA-API-01 · auto

Every API test asserts the status code of the response it checks (`assert response.status_code == 409`).

### QA-API-02 · review

Besides the status, a test asserts the part of the body the AC is about; for a rejected request, the problem `rule` when the contract names one.

- **Fixed:** reference tests asserted only status codes.

### QA-API-03 · review

An invariant that must hold under concurrency is tested with truly parallel requests (`asyncio.gather` over an async client) and asserts that exactly one succeeds.
