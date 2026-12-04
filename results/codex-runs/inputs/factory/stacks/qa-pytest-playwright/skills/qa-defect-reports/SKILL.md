---
name: qa-defect-reports
description: Explains how the QA Agent separates its own broken tests from product defects, confirms a failure, and reports it in the result so the Factory can reopen the task that owns the behaviour. Use whenever a QA test fails.
---

# Reporting defects

Rules: QA-DEF-01 … QA-DEF-03, QA-STRUCT-02.

## Is it my bug or the product's?

| Symptom                                                                    | Whose                     | What to do                                   |
| -------------------------------------------------------------------------- | ------------------------- | -------------------------------------------- |
| Error in fixture or setup, import error, wrong URL, locator never attached | QA                        | fix the test; the suite gate fails otherwise |
| Assertion fails: status, body, message, state differs from the AC          | product                   | re-run once; still failing → defect          |
| Passes and fails on re-runs without changes                                | QA (test is not isolated) | fix isolation or waits; never report it      |

## A defect

```json
{
  "id": "D-1",
  "taskId": "B-02",
  "acId": "AC-2",
  "ruleId": "BKG-INV-001",
  "test": "test_b02_ac2_parallel_requests_book_once",
  "title": "Two parallel bookings of the same free stay both succeed",
  "steps": ["Create a free room", "Send 2 parallel POST /bookings for the same stay"],
  "expected": "one 201 and one 409 with rule BKG-INV-001",
  "actual": "two 201 responses; the room is double-booked"
}
```

- `taskId` is one of your task's `verifies`: the task that owns the behaviour, not the one where you noticed it (a wrong price on the card is the backend task if the API returns it wrong, the frontend task if the API is right).
- `test` is the name the suite reports (pytest function, Playwright title); the Factory matches it against the JUnit reports (QA-DEF-01).
- Every failing test has a defect, and the AC's entry in `verified` has `outcome: failed`.

## After the fix

The Factory reopens the task with your defect as feedback and re-runs your task when it is done again. Re-run the defect's test first; never change a test to make it pass (QA-DEF-03).
