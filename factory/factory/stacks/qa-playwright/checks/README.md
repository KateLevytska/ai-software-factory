# Convention checks — `qa-playwright`

`run.mjs` enforces the **auto** rules of `../conventions/` that the quality gates do not cover. Each check is named after its rule id; `enforcement.json` records who enforces every auto rule, and `npm run check:skills` fails if an auto rule has no enforcer or a mapped check does not exist.

```bash
node run.mjs            # from the QA root; exit 1 on findings
node run.mjs --json     # machine-readable, used by the Quality Service
```

| Enforcer              | Rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run.mjs` (26 checks) | file layout, no `.only` or unexplained skips, no product imports, no database access, no hard-coded URLs or passwords, task+AC test names, no fixed waits, no literal dates or naive now, role/label locators, web-first assertions, status asserted in API tests, copies and repeated definitions, unused exports, verb-named functions, no public state, test data generated per test and deleted after it, the body asserted with a 201/409/422 (also among several statuses), rule ids through the generated `RuleId`, no request written out that a helper of `support/` makes, no constant or helper defined again in a second file |
| quality gates         | QA-TRACE-02 (`domain-trace`), QA-TRACE-03 (`verification-trace`), QA-DEF-01 (`defect-evidence` from the JUnit reports of `api-suite` and `e2e-suite`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

**Limits.** Checks are text-based (regular expressions over TypeScript), not AST-aware. Exceptions are added here with a test, never as comments in test code. The Review Agent covers the **review** rules.

**Tests.** `run.test.mjs`: every check must fire on `fixtures/bad.mjs` (the reference suite's smells) in the expected file and line, and find nothing in `fixtures/good.mjs`.

`node run.mjs --helpers` (from the QA root) prints the index of `support/` and the page objects — every export with its parameters and the first sentence of its doc comment (`helpers.mjs`) — that a QA run reads once instead of opening each helper file.
