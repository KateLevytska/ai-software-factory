---
name: be-skill-index
description: Maps each kind of backend work on the fastify-postgres stack to the skills that must be in context. Used by the Context Builder to preload skills and by the Backend Agent to confirm nothing is missing. Use at the start of every backend task.
---

# Backend skill index — `fastify-postgres`

Rules live in `conventions/` of this stack (ids like `BE-DATA-04`). Skills explain how to apply them; when a skill and a rule disagree, the rule wins and the skill is a defect to report.

All paths are relative to the backend root (`stack.yaml → paths.root`, e.g. `backend/`). Code is TypeScript run directly by Node 24: relative imports end in `.ts`, closed sets are `enum`s (`node --experimental-transform-types`).

## Always in context

`be-project-structure`, `be-errors-problem-details`, `be-testing-vitest`, `be-code-quality` — plus the core skills `result-format` and `ac-traceability`.

## By kind of work

| Kind of work (from the task) | Add these skills                                                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read endpoint                | `be-api-endpoints`, `be-db-kysely`, `be-auth-ownership`                                                                                                 |
| Write endpoint               | `be-api-endpoints`, `be-db-kysely`, `be-auth-ownership`, `be-transactions-constraints`, `be-migrations-kysely`                                          |
| Schema change                | `be-db-kysely`, `be-migrations-kysely`, `be-transactions-constraints`                                                                                   |
| Owned resources and roles    | `be-auth-ownership`, `be-db-kysely`                                                                                                                     |
| Error handling               | `be-errors-problem-details`, `be-api-endpoints`                                                                                                         |
| Bug fix                      | `be-testing-vitest` for the regression test, which comes first; name the code in the kind — `Bug fix (Write endpoint)` — and that row's skills come too |

A task usually spans several rows; take the union. Server-side domain skills (`booking-*` and others) come from the active domain package, not from this index: they say **what** must hold, these skills say **how** on this stack.

## Status of this index

There are no template skills (`tpl-*`) for this stack yet. The stack sandbox (`sandbox-backend/`) implements the examples; a mismatch found in a run is reported in `openQuestions`, not worked around.
