# QA-DATA — Data, time and stability

[← QA-TRACE](03-traceability.md) · [Index](README.md) · [QA-UI →](05-ui.md)

Stack `qa-playwright` · 7 rules (6 auto, 1 review). Legend and terms: [Index](README.md#legend).

### QA-DATA-01 · auto

No fixed waits: no `page.waitForTimeout`, no `setTimeout` sleeps. Wait for an observable condition instead.

### QA-DATA-02 · review

Each test creates its own data with unique values (factories) and never depends on the order of tests or on data another test left behind.

### QA-DATA-03 · auto

No literal calendar dates and no `new Date()` outside `support/dates.ts`: stays are computed from today in the location time zone (`buildStay({ fromToday: 30, nights: 2 })`), so the suite does not rot.

- **Fixed:** the reference computed dates with naive `datetime.now()` in the runner's zone.

### QA-DATA-04 · auto

Only API tests move the product's clock: `PUT /test/clock` (and a helper that calls it) appears in `api/` and `support/`, never in `e2e/`. Two QA agents verify frontend and backend tasks at the same time against one running product; a browser test takes its dates from the data it created (`support/dates.ts`), so a clock that an API test pinned meanwhile cannot break it.

### QA-DATA-05 · auto

No sleeping through `timers/promises`: a helper that waits imports neither `node:timers/promises` nor `timers/promises` (an alias such as `pause` hides a fixed wait from QA-DATA-01). Wait for the condition: `expect.poll`, `expect(...).toPass()`.

### QA-DATA-06 · auto

The mechanical part of QA-DATA-02, checked in specs: no e-mail address written as a literal (`'changed@qa.example.com'`: every run sends the same one), and no test data built when the module loads (`const STAY = buildStay(…)` at the top of a spec is shared by every test of the worker and every repeat). Build data inside the test or a fixture, with the generators of `support/`.

### QA-DATA-07 · auto

A test removes what it made, for good, even when it fails. Every helper that creates data (`createHotel`, `createRoom`, `uploadHotelPhoto`, a test user, a booking) registers what it made in a cleanup fixture (`support/fixtures/cleanup.ts`, merged into the fixtures with `mergeTests`); the fixture's teardown calls `POST /test/cleanup` with those ids. After the whole run, `teardown/global-teardown.ts` (the stack's, protected) calls `POST /test/sweep` for leftovers. Test data carries the mark the sweep reads: names start with `QA `, e-mails are generated in the test domain. The check reports a support file that creates data through test support while nothing in `support/` calls the cleanup.

- **Why:** run-6, the suites left tens of thousands of hotels and 2.2 GB of photos; in a cloud environment that is a bill.
