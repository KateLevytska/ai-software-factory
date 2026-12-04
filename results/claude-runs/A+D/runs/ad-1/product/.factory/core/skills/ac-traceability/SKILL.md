---
name: ac-traceability
description: Maps every acceptance criterion id of a task to the code that implements it and the tests that prove it. Use while implementing or testing any task that has acceptance criteria.
---

# Acceptance-criteria traceability

Checked by: `ac-trace`, `domain-trace`, `verification-trace`.

Every task arrives with acceptance criteria that have stable ids (`AC-1`, `AC-2`, …). The Factory accepts a task only when each id is traced to code **and** to at least one test.

## Procedure

1. Before coding, list the AC ids and restate each in one line in your own words. If an AC cannot be verified by a test (vague, subjective, contradicts another AC or a domain rule), stop and hand back to `product-analyst` with the id.
2. For each AC, decide the smallest place in the code where it is satisfied and the test that would fail without it.
3. One title format for every test of every stage — unit, API and browser, executor and QA (24.11, run-8: three formats, and a wrong tag nobody caught): `<task id> AC-<n>: <behaviour> @<rule id>`, e.g. `it('B-02 AC-2: an overlapping stay is rejected @BKG-INV-001', …)`, `test('B-02 AC-2: … @BKG-INV-001', …)`. The task is the one whose AC the test proves; the `@<rule id>` only when the test exercises that domain rule (Playwright reads it as a tag). A test that proves no AC (a building block) keeps the behaviour and the tag: `it('counts nights across a DST change @BKG-INV-004')`.
4. The `domain-trace` gate requires each rule of the task as `@<rule id>` in a test title; a rule written in a comment or an import does not count. A tag on a test that does not exercise the rule is a `major` finding: the rule reads as tested without evidence.
5. Record the mapping in `acTrace` of your result (skill `result-format`). Use `partial` honestly and explain what is missing in `note`.
6. An AC marked `verifiedBy: qa` (layout at a width, a real browser): test what a unit test can reach, report `partial` with a `note` on what QA must check; the `ac-trace` gate accepts it. An AC that only a browser can show but is not marked so: report `partial` and add a `checkDefects` entry for the gate `ac-trace` naming the AC and why — a person decides instead of a rework.

## What does not count as coverage

- A test that only checks the component renders (`should create`).
- A test that asserts mocked values back.
- Code that "should" handle the case but has no test that exercises it.
