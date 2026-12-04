# QA-TRACE — Traceability

[← QA-BOX](02-black-box.md) · [Index](README.md) · [QA-DATA →](04-data.md)

Stack `qa-playwright` · 4 rules (3 auto, 1 review). Legend and terms: [Index](README.md#legend).

### QA-TRACE-01 · auto

Every test title starts with the verified task and AC, in API and browser tests alike: `test('B-02 AC-2: two guests cannot book the same room', …)`.

- **Fixed:** reference tests were named after rows of a test sheet (`ID: 96`), so a failure could not be traced to a requirement.

### QA-TRACE-02 · auto

A test of a domain rule carries its id as a tag at the end of its title, the one format of every stage (skill `ac-traceability`): `test('B-02 AC-2: … @BKG-INV-001', …)` (gate `domain-trace`).

### QA-TRACE-03 · auto

Every AC of every verified task has at least one test in `verified` (gate `verification-trace`).

### QA-TRACE-04 · review

Every clause of an AC has its own test: each page, width, role and data case it names, each state in time (before any input, while typing, after the field is left) and each part joined by "and". A clause without a test is not covered, even when other tests carry the AC's id; the title names the clause (`'F-02 AC-3: the dim layer covers the photo on /register'`). A clause that needs a later task is `deferred`. An AC has the outcome of its weakest clause: one clause that cannot be tested from outside now makes the whole AC `deferred` or `internal`, and its `reason` names the clauses the tests prove.

- **Fixed (LAB-07 review):** AC-3 (photo, dim layer, gradient, inverse text, no theme switch) was checked on one page with the gradient only; AC-13 had no test of the state before the field is left.
