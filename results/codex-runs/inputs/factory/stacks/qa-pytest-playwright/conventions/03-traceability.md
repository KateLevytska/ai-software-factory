# QA-TRACE — Traceability

[← QA-BOX](02-black-box.md) · [Index](README.md) · [QA-DATA →](04-data.md)

Stack `qa-pytest-playwright` · 3 rules (3 auto, 0 review). Legend and terms: [Index](README.md#legend).

### QA-TRACE-01 · auto

Every test name starts with the verified task and AC: `def test_b02_ac2_parallel_requests_book_once`, `test('B-02 AC-2: two guests cannot book the same room', …)`.

- **Fixed:** reference tests were named after rows of a test sheet (`ID: 96`), so a failure could not be traced to a requirement.

### QA-TRACE-02 · auto

A test of a domain rule carries its id: `@pytest.mark.rule("BKG-INV-001")`, `test('…', { tag: '@BKG-INV-001' }, …)` (gate `domain-trace`).

### QA-TRACE-03 · auto

Every AC of every verified task has at least one test in `verified` (gate `verification-trace`).
