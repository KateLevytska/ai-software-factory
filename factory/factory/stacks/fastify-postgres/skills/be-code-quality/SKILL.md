---
name: be-code-quality
description: Shows how a backend task on the fastify-postgres stack reuses what main already has instead of writing it again, where code that two features share belongs, and the self-review the backend reviewer repeats point by point. Use in every backend task, before writing a function and again before finishing.
---

# Backend code quality

Rules: BE-CQ-05 … BE-CQ-07, BE-CQ-13, BE-CQ-15, BE-CQ-16, BE-STRUCT-04, BE-DATA-04, BE-ERR-04, BE-TEST-03.

## Before you write a function

Main already holds the work of earlier tasks; a second copy of it is the review finding that comes back most often.

1. Read the index of the shared code, once, at the start: from `backend/`, `node <Factory root>/factory/stacks/fastify-postgres/checks/run.mjs --helpers` (the script `checkConventions` runs). It lists every export of `src/core/` and of `test/support/` with its parameters and what it does; `--only test/support` (or any part of a path) narrows it. Open a shared file only to change it or when the index does not say enough. Another feature's code is not in the index: search the words your function would be named after (`grep -rni "nights\|stay\|executor" src/features`).
2. One does the job: import it. One almost does: extend it where it lives, with its tests, instead of writing a second.
3. It lives in another feature and you need it too: move it to `src/core/<topic>.ts` without the feature's name, import it in both features (BE-STRUCT-04). Another feature's use cases are reached through its service.
4. A message, a schema description or a set of schema fields you need twice: one constant, imported.

## Where shared code goes

| What two features share                                       | Where it goes                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| a pure rule or calculation (nights of a stay, the stay check) | `src/core/<topic>.ts`, one topic per file                    |
| the type a repository runs on                                 | `Executor` in `src/core/db.ts`                               |
| the fields of a request or response (the dates of a stay)     | `src/core/<topic>-schema.ts`, spread into both schemas       |
| a step every write repeats (transaction, constraint → error)  | one function in `src/core/`                                  |
| a user-facing message                                         | the domain error of the rule, or one constant in `src/core/` |

## What the checks report

`npm run check:conventions` reports a run of 40 tokens over 4 lines found twice (BE-CQ-15) and an exported name, an enum's values or a sentence defined twice (BE-CQ-16); the route, service and repository of one feature may share a name. Each finding names the other place. The same logic in other words is what only the reviewer sees (BE-CQ-05).

## Checklist

Before you finish, read your own diff (`git diff main -- .`) against these points; the backend reviewer checks the same ones.

- [ ] Nothing you wrote already exists in `src/` under another name, and nothing is written twice in your change (BE-CQ-05).
- [ ] No branch or parameter for a case the contract does not have (BE-CQ-06); a mapping is a `Record` or a schema (BE-CQ-07).
- [ ] Logic in `service.ts`, queries in `repository.ts`, shared pure functions in `src/core/` (BE-CQ-13).
- [ ] Each domain rule holds when two requests arrive together: the database decides (BE-DATA-04), every error code it can raise for that write is handled — a constraint violation becomes the rule's 409 or 422, a deadlock or serialization failure is retried or answered as a conflict, never a 500 (BE-ERR-04) — and a test races two requests (BE-TEST-03).
- [ ] Each AC read from the code once more: another user, an empty result, the same request twice, a value at the limit of the contract.
- [ ] No value from a request reaches the database outside its column: a number has a `maximum` the column holds (an `integer` column: 2 147 483 647), an offset too, a required text has `minLength: 1` and `pattern: '\\S'` (blank is not text) — otherwise PostgreSQL answers 22003/22P02 and the user gets a 500 (BE-ERR-02). Where a domain rule already refuses such a value before any write with its own answer (a party above the capacity: the rule and the capacity in the detail), the rule answers, not the schema's maximum: the limit must never replace the answer an AC or the contract asks for.
- [ ] A closed set of the contract (a currency, a state, a role) is an enum in the schema and in the code; a config value of such a set is checked when the app starts, never passed on as a free string (BE-API-04).
- [ ] Money is `numeric(12, 2)` in the database and a decimal string in the API (BE-DATA-05), never `integer` or a float: the longest stay (`PRODUCT_CONFIG.domain.stay.maxNights` nights) at the contract's top price overflows it (BE-DATA-06).
- [ ] A step two features need — paging (`Promise.all` of the page and the count), a required-text check, a row mapping — is one function in `src/core/` (BE-CQ-13, BE-CQ-05).
- [ ] Each test fails if its requirement breaks: it asserts the body or the stored rows, not only the status; a filter test also asserts what must not come back (another role, another hotel).
- [ ] A counter (failed sign-ins, codes sent) is one upsert per request (`be-transactions-constraints` → A counter): no `SELECT … FOR UPDATE` of a row that may be missing, no delete of a row another request may wait on, and a success never resets a limit an attacker could reset with an account of their own (DEF-SEC-01).
- [ ] A test owns its rows: it never counts, pages or orders rows other tests create in shared tables — it filters by its own ids or a unique prefix (BE-TEST-05).
- [ ] `check:conventions`, ESLint, `tsc` and the tests pass.
