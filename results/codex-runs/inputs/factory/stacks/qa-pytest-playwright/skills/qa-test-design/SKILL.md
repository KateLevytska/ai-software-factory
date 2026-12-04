---
name: qa-test-design
description: Explains how the QA Agent turns acceptance criteria and domain scenarios into black-box test cases - one test per behaviour, boundaries, invalid input, roles and races - and how it splits them between API and browser tests. Use before writing any QA test.
---

# Designing acceptance tests

Rules: QA-TRACE-01 … QA-TRACE-03, QA-DATA-02, QA-STRUCT-03, QA-BOX-04.

## From criteria to cases

For every AC of every verified task, write down the cases that would **fail if the AC were wrong**:

| Ask                            | Example (hotel, B-02 AC-2 "an overlapping stay is rejected")        |
| ------------------------------ | ------------------------------------------------------------------- |
| The main positive case         | free room, valid stay → 201                                         |
| The boundary on each side      | stay ending on the check-in day of another booking → 201 (touching) |
| The negative the AC names      | stay overlapping by one night → 409, rule `BKG-INV-001`             |
| Who may do it                  | another customer cannot see or cancel it (if the task names roles)  |
| What happens under concurrency | two parallel requests for the same free stay → exactly one 201      |

Then add every case listed under **Scenario** in `invariants.md` for the rules the task touches. They are the minimum.

## API or browser?

- **API test** when the AC is about data, rules, codes or concurrency. Fast, precise, no flakiness from rendering.
- **Browser test** when the AC is about what a user sees or does: messages, disabled actions, navigation, the whole journey. Keep them few and end-to-end (search → book → see it in "my bookings").
- The operation an AC is about goes through the public API or the browser, as a user does it; test-support routes only prepare what it needs (QA-BOX-04).
- One behaviour per test; the test name starts with task and AC (`test_b02_ac2_touching_stays_are_allowed`).

## Record the mapping

Every AC of every verified task goes into `verified` with its test files and the outcome of this run. An AC that cannot be tested from outside is a handback to `product-analyst`, not an untested line.
