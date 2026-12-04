# QA-DATA — Data, time and stability

[← QA-TRACE](03-traceability.md) · [Index](README.md) · [QA-UI →](05-ui.md)

Stack `qa-pytest-playwright` · 3 rules (2 auto, 1 review). Legend and terms: [Index](README.md#legend).

### QA-DATA-01 · auto

No fixed waits: no `time.sleep`, no `asyncio.sleep` with a delay, no `page.waitForTimeout`. Wait for an observable condition instead.

### QA-DATA-02 · review

Each test creates its own data with unique values (factories) and never depends on the order of tests or on data another test left behind.

### QA-DATA-03 · auto

No literal calendar dates and no naive "now": dates are computed from today in the location time zone through a helper (`stay(days_from_today=30, nights=2)`), so the suite does not rot.

- **Fixed:** the reference computed dates with naive `datetime.now()` in the runner's zone.
