# Conventions — `fastify-postgres` v0.1.0

The single source of truth for backend code the Factory produces on this stack. Skills (`be-*`) cite rule ids from these files, the Review Agent checks code against them, and `checks/` (or the tool named in `checks/enforcement.json`) enforces every rule marked **auto**.

**56 rules** in 9 sections: 41 enforced automatically, 15 by review.

## Architecture

| Section                       | Topic             | Rules | Auto |
| ----------------------------- | ----------------- | ----- | ---- |
| [BE-STRUCT](01-structure.md)  | Project structure | 5     | 4    |
| [BE-API](02-api.md)           | HTTP API          | 5     | 4    |
| [BE-CODE](08-code-hygiene.md) | General hygiene   | 5     | 5    |
| [BE-CQ](09-code-quality.md)   | Code quality      | 19    | 15   |

## Data and correctness

| Section                    | Topic                        | Rules | Auto |
| -------------------------- | ---------------------------- | ----- | ---- |
| [BE-DATA](03-data.md)      | Data access and transactions | 7     | 5    |
| [BE-MIG](04-migrations.md) | Migrations                   | 4     | 3    |
| [BE-ERR](05-errors.md)     | Errors                       | 4     | 2    |
| [BE-SEC](06-security.md)   | Security and ownership       | 5     | 3    |

## Quality

| Section                  | Topic | Rules | Auto |
| ------------------------ | ----- | ----- | ---- |
| [BE-TEST](07-testing.md) | Tests | 6     | 4    |

## Legend

- **Rule id** `BE-<SECTION>-<NN>` is stable. Skills, review reports and checks cite it. Never renumber a rule; deprecate it instead.
- **auto** means a deterministic check in `checks/run.mjs`, a tool (ESLint, Prettier, `tsc`) or a quality gate of `validation.yaml`. **review** means the Review Agent checklist.
- **Fixed** marks a defect found in the reference API that this stack forbids.
- `<feature>` is a feature folder name in `kebab-case` (e.g. `availability`, `bookings`).

**Reference.** The rules were extracted from the restaurant booking API `reference-backend` (FastAPI + MongoDB) and restated for Node.js + TypeScript, the language of the Factory itself (thesis 3.2). The reference's layering is kept; its storage-level guarantees, error mapping, time handling and ownership checks are the defects these rules fix. Agents never read the reference at runtime.

## Adding or changing a rule

1. Put the rule in the section file that owns the topic and give it the next free number.
2. Mark its enforcement. For **auto**, add the check to `checks/run.mjs` (or the tool) and to `checks/enforcement.json` in the same change.
3. Update the counts above and run `npm run check:skills`.
