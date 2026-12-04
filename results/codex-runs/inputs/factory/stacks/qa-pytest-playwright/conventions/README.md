# Conventions — `qa-pytest-playwright` v0.1.0

The single source of truth for acceptance tests the Factory's QA Agent writes. Skills (`qa-*`) cite rule ids from these files, the Review Agent checks tests against them, and `checks/` (or the gate named in `checks/enforcement.json`) enforces every rule marked **auto**.

**22 rules** in 7 sections: 14 enforced automatically, 8 by review.

## Isolation and structure

| Section                        | Topic        | Rules | Auto |
| ------------------------------ | ------------ | ----- | ---- |
| [QA-STRUCT](01-structure.md)   | Structure    | 3     | 2    |
| [QA-BOX](02-black-box.md)      | Black box    | 4     | 3    |
| [QA-TRACE](03-traceability.md) | Traceability | 3     | 3    |

## Writing tests

| Section               | Topic                    | Rules | Auto |
| --------------------- | ------------------------ | ----- | ---- |
| [QA-DATA](04-data.md) | Data, time and stability | 3     | 2    |
| [QA-UI](05-ui.md)     | Browser tests            | 3     | 2    |
| [QA-API](06-api.md)   | API tests                | 3     | 1    |

## Reporting

| Section                 | Topic   | Rules | Auto |
| ----------------------- | ------- | ----- | ---- |
| [QA-DEF](07-defects.md) | Defects | 3     | 1    |

## Legend

- **Rule id** `QA-<SECTION>-<NN>` is stable. Skills, review reports and checks cite it. Never renumber a rule; deprecate it instead.
- **auto** means a deterministic check in `checks/run.mjs` or a quality gate of `core/agents/qa-agent/validation.yaml`. **review** means the Review Agent checklist.
- **Fixed** marks a smell of the reference QA suite that this stack forbids.
- Task ids (`B-02`) and AC ids (`AC-2`) come from the Factory backlog; rule ids (`BKG-INV-001`) from the domain package.

**Reference.** The rules were extracted from the restaurant product's API suite `reference-api-tests` (pytest + requests). Agents never read it at runtime.

## Adding or changing a rule

1. Put the rule in the section file that owns the topic and give it the next free number.
2. Mark its enforcement. For **auto**, add the check to `checks/run.mjs` (or the gate) and to `checks/enforcement.json` in the same change.
3. Update the counts above and run `npm run check:skills`.
