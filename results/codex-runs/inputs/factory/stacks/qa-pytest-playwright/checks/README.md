# Convention checks — `qa-pytest-playwright`

`run.mjs` enforces the **auto** rules of `../conventions/` that the quality gates do not cover. Each check is named after its rule id; `enforcement.json` records who enforces every auto rule, and `npm run check:skills` fails if an auto rule has no enforcer or a mapped check does not exist.

```bash
node run.mjs            # from the QA root; exit 1 on findings
node run.mjs --json     # machine-readable, used by the Quality Service
```

| Enforcer              | Rules                                                                                                                                                                                                                                                             |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run.mjs` (11 checks) | file layout, no `.only` or unexplained skips, no product imports, no database access, no hard-coded URLs or passwords, task+AC test names, no fixed waits, no literal dates or naive now, role/label locators, web-first assertions, status asserted in API tests |
| quality gates         | QA-TRACE-02 (`domain-trace`), QA-TRACE-03 (`verification-trace`), QA-DEF-01 (`defect-evidence` from the JUnit reports of `api-suite` and `e2e-suite`)                                                                                                             |

**Limits.** Checks are text-based (regular expressions over Python and TypeScript), not AST-aware. Exceptions are added here with a test, never as comments in test code. The Review Agent covers the **review** rules.

**Tests.** `run.test.mjs`: every check must fire on `fixtures/bad.mjs` (the reference suite's smells) in the expected file and line, and find nothing in `fixtures/good.mjs`.
