# QA-DEF — Defects

[← QA-API](06-api.md) · [Index](README.md) · [QA-CQ →](08-code-quality.md)

Stack `qa-playwright` · 3 rules (1 auto, 2 review). Legend and terms: [Index](README.md#legend).

### QA-DEF-01 · auto

Every failing test is reported as a defect of a verified task, and every defect points at a test that fails in the run (gate `defect-evidence`). A test that errors in its own setup is not a defect: it fails the suite gate and is fixed by QA.

### QA-DEF-02 · review

A defect names the task, the AC or rule, the steps, the expected and the actual outcome in product words, so the developer agent can act on it without re-running the suite.

### QA-DEF-03 · review

QA never fixes product code and never weakens a test to make it pass; a test changes only when the criterion or the contract changed.
