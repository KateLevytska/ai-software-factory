# Convention checks — `fastapi-postgres`

`run.mjs` enforces the **auto** rules of `../conventions/` that ruff, mypy and the quality gates do not cover. Each check is named after its rule id; `enforcement.json` records who enforces every auto rule, and `npm run check:skills` fails if an auto rule has no enforcer or a mapped check does not exist. It is written in Node on purpose: the Factory runs it without the product's Python environment.

```bash
node run.mjs app            # from the backend root; exit 1 on findings
node run.mjs app --json     # machine-readable, used by the Quality Service
```

| Enforcer              | Rules                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run.mjs` (20 checks) | feature package layout and import boundaries, HTTP-only routers, declared response models and status codes, typed models, no SQL formatting, transactions in services, aware date-times, async DB access, reversible migrations, domain errors, no swallowed exceptions, no secrets or env reads outside config, tests per feature, no wall-clock waits, no `print`, named suppressions |
| `api_contract.py`     | BE-API-04: the app's OpenAPI matches `ApiContract` (paths, methods, success and error codes, request bodies) — gate `api-contract`                                                                                                                                                                                                                                                      |
| ruff / mypy           | BE-CODE-01…03, plus `DTZ` and `S105/S106` as a second line for BE-DATA-05 and BE-SEC-01                                                                                                                                                                                                                                                                                                 |
| quality gates         | BE-MIG-01 (`migrations`), BE-TEST-02 (`ac-trace`, `domain-trace`), BE-TEST-04 (`coverage-new-files`)                                                                                                                                                                                                                                                                                    |

**Limits.** Checks are text-based (regular expressions over Python source), not AST- or type-aware: fast and dependency-free, but they can miss cleverly written code. Exceptions are added here with a test, never as comments in product code. The Review Agent covers the **review** rules.

**Tests.** `run.test.mjs`: every check must fire on `fixtures/bad.mjs` (a miniature of the reference API's defects) in the expected file and line, and find nothing in `fixtures/good.mjs`. Fixtures are JS modules materialised into a temp dir, so no Python files live in the Factory's knowledge tree.
