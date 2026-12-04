---
name: qa-defect-reports
description: Explains how the QA Agent separates its own broken tests from product defects, confirms a failure, and reports it in the result so the Factory can reopen the task that owns the behaviour. Use whenever a QA test fails.
---

# Reporting defects

Rules: QA-DEF-01 … QA-DEF-03, QA-STRUCT-02.

## Is it my bug or the product's?

| Symptom                                                           | Whose         | What to do                                                                                                      |
| ----------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------- |
| Confirmed error in test code, fixture, import, URL or locator     | QA            | fix the test; the suite gate fails otherwise                                                                    |
| Assertion fails: status, body, message, state differs from the AC | product       | re-run once; still failing → defect                                                                             |
| Passes and fails on re-runs without changes                       | not known yet | investigate test isolation, shared state and product concurrency; do not assign it to QA from the symptom alone |

## Intermittent failures

A setup failure is not automatically a QA bug: a valid setup request may expose a product failure. Turn a suspected product failure into a focused assertion test so its current JUnit report can evidence the defect.

Keep the first failure's trace or report, the product revision, test data or random seed, request timing and expected/actual values; redact credentials. Do not rerun to see whether it repeats: a test that passes alone and fails only beside other specs (another spec moves the product's clock or its data) goes into `checkDefects` as flaky, naming the spec that disturbs it, and you finish. Check fixtures, teardown, waits and shared state first, then competing product requests and state transitions. A passing repeat does not invalidate a recorded failure. Fix a proven QA error; report an evidenced product race against its owner. If the cause is still unknown, state that uncertainty and the evidence in the result rather than inventing an owner or claiming the behaviour is reliable. A defect still needs a failing test in the current suite report (`defect-evidence`); a trace from an earlier run alone does not satisfy that gate.

## A defect

```json
{
  "id": "D-1",
  "taskId": "B-02",
  "acId": "AC-2",
  "ruleId": "BKG-INV-001",
  "test": "B-02 AC-2: two parallel bookings of the same stay — exactly one succeeds",
  "title": "Two parallel bookings of the same free stay both succeed",
  "steps": ["Create a free room", "Send 2 parallel POST /bookings for the same stay"],
  "expected": "one 201 and one 409 with rule BKG-INV-001",
  "actual": "two 201 responses; the room is double-booked"
}
```

- `taskId` is one of your task's `verifies`: the task that owns the behaviour, not the one where you noticed it (a wrong price on the card is the backend task if the API returns it wrong, the frontend task if the API is right).
- `test` is the Playwright title as the suite reports it (`@tags` may be left out); the Factory matches it against the JUnit reports (QA-DEF-01).
- Every failing test has a defect, and the AC's entry in `verified` has `outcome: failed`.

## One report per round

Verify every AC of every task you verify and run all of your task's tests before you finish (the Factory's gates run the whole suite once after you): all defects go into one result, and the Factory reopens each owning task once with all of its defects. Do not hand back after the first failure.

## After the fix

The Factory reopens the task with your defects as feedback and re-runs your task when it is done again. Then you verify the fix, you do not test the task again: re-run the defects' tests — they decide the verdict, and the Factory's gates run only those (the first verification ran the whole regression); never change a test to make it pass (QA-DEF-03). Do not explore, write new tests or report a problem you did not find in the first round. A defect still open is reported again; a test of the suite the fix broke is a new defect of the fix. All fixed and the suite green → passed.
