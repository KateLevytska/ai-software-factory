# QA-API — API tests

[← QA-UI](05-ui.md) · [Index](README.md) · [QA-DEF →](07-defects.md)

Stack `qa-playwright` · 4 rules (2 auto, 2 review). Legend and terms: [Index](README.md#legend).

### QA-API-01 · auto

Every API test asserts the status of the response it checks (`expect(response.status()).toBe(409)`).

### QA-API-02 · review

Besides the status, a test asserts the part of the body the AC is about; for a rejected request, the problem `rule` when the contract names one.

- **Fixed:** reference tests asserted only status codes.

### QA-API-03 · review

An invariant that must hold under concurrency is tested with truly parallel requests (`Promise.all` over `request.post`) and asserts that exactly one succeeds.

### QA-API-04 · auto

The mechanical part of QA-API-02, checked: an API test that expects a status with a body that matters — `409` or `422`, whose problem names a rule or a field, and `201`, whose created resource is the point — also reads the body: `readProblem(response)`, `response.json()`, or a helper that asserts it (`expect…`, `read…`). The status alone passes for a broken body.

- **Fixed (run-6):** 19 QA reviews returned tests that checked only the status of a create or a list (QA-API-02). A `200` stays the reviewer's: it can be the point itself (a visitor may read it, the new password signs in).
