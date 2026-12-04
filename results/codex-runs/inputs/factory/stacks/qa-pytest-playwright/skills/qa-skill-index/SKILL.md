---
name: qa-skill-index
description: Maps each kind of QA work on the qa-pytest-playwright stack to the skills that must be in context. Used by the Context Builder to preload skills and by the QA Agent to confirm nothing is missing. Use at the start of every QA task.
---

# QA skill index — `qa-pytest-playwright`

Rules live in `conventions/` of this stack (ids like `QA-BOX-01`). Skills explain how to apply them; when a skill and a rule disagree, the rule wins and the skill is a defect to report.

All paths are relative to the QA root (`stack.yaml → paths.root`, e.g. `qa/`). The product under test runs elsewhere; its addresses are `API_URL` and `BASE_URL`.

## Always in context

`qa-test-design`, `qa-defect-reports` — plus the core skills `result-format` and `ac-traceability`.

## By kind of work

| Kind of work (from the task) | Add these skills                    |
| ---------------------------- | ----------------------------------- |
| Acceptance suite             | `qa-api-tests`, `qa-e2e-playwright` |
| API acceptance suite         | `qa-api-tests`                      |
| User journey                 | `qa-e2e-playwright`                 |
| Regression after a defect    | the skill of the failing suite      |

Domain scenarios come from the active domain package (`invariants.md`) and its server-side skills: they say what must hold; these skills say how to prove it from outside.

## Status of this index

There is no QA sandbox yet: examples follow the conventions but are not yet run against a reference product.
