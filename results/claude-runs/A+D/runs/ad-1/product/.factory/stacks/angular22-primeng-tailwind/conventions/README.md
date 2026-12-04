# Conventions — `angular22-primeng-tailwind` v0.1.0

The single source of truth for frontend code the Factory produces on this stack. Skills (`fe-*`, `tpl-*`) cite rule ids from these files, the Review Agent checks code against them, and `checks/` enforces every rule marked **auto**.

**126 rules** in 19 sections: 76 enforced automatically, 50 by review.

## Architecture

| Section                       | Topic             | Rules | Auto |
| ----------------------------- | ----------------- | ----- | ---- |
| [FE-STRUCT](01-structure.md)  | Project structure | 11    | 8    |
| [FE-NAME](02-naming.md)       | Naming            | 9     | 8    |
| [FE-CODE](17-code-hygiene.md) | General hygiene   | 6     | 5    |
| [FE-CQ](18-code-quality.md)   | Code quality      | 20    | 16   |

## Components and state

| Section                                | Topic                                | Rules | Auto |
| -------------------------------------- | ------------------------------------ | ----- | ---- |
| [FE-COMP](03-components.md)            | Components                           | 10    | 8    |
| [FE-SPLIT](04-smart-presentational.md) | Smart pages, presentational children | 4     | 1    |
| [FE-STATE](05-state.md)                | State                                | 4     | 2    |
| [FE-PERF](15-performance.md)           | Performance                          | 5     | 3    |

## Data and security

| Section                            | Topic                   | Rules | Auto |
| ---------------------------------- | ----------------------- | ----- | ---- |
| [FE-DATA](06-data-access.md)       | Data access             | 7     | 5    |
| [FE-HTTP](07-http-interceptors.md) | Interceptors            | 5     | 1    |
| [FE-ERR](08-errors.md)             | Errors and async states | 5     | 0    |
| [FE-AUTH](11-auth-roles.md)        | Roles and guards        | 4     | 2    |

## Forms and navigation

| Section                   | Topic   | Rules | Auto |
| ------------------------- | ------- | ----- | ---- |
| [FE-FORM](09-forms.md)    | Forms   | 5     | 2    |
| [FE-ROUTE](10-routing.md) | Routing | 4     | 4    |

## Styling and UI

| Section                       | Topic                     | Rules | Auto |
| ----------------------------- | ------------------------- | ----- | ---- |
| [FE-TW](12-tailwind.md)       | Tailwind CSS v4           | 10    | 6    |
| [FE-PRIME](13-primeng.md)     | PrimeNG                   | 7     | 4    |
| [FE-TEXT](14-ui-text-a11y.md) | UI text and accessibility | 6     | 2    |
| [FE-UI](19-ui-patterns.md)    | Page patterns             | 7     | 2    |

## Quality

| Section                  | Topic | Rules | Auto |
| ------------------------ | ----- | ----- | ---- |
| [FE-TEST](16-testing.md) | Tests | 7     | 4    |

## Legend

- **Rule id** `FE-<SECTION>-<NN>` is stable. Skills, review reports and checks cite it. Never renumber a rule; deprecate it instead.
- **auto** means a deterministic check in `checks/` or lint. **review** means the Review Agent checklist.
- **Kept** marks a pattern taken from the reference app. **Fixed** marks a smell found there that this stack forbids.
- `<prefix>` is the project's selector prefix from `project.yaml` (e.g. `ht`); `<Prefix>` is its PascalCase form.

**Reference.** The rules were extracted from the restaurant booking app `reference-frontend` (Angular 20.3). Paths in Kept/Fixed notes are relative to its `src/app/`. Agents never read the reference at runtime.

## Adding or changing a rule

1. Put the rule in the section file that owns the topic and give it the next free number.
2. Mark its enforcement. For **auto**, add the check to `checks/` in the same change.
3. Update the counts above and run `npm run check:skills`. It rejects duplicate ids and skills that cite unknown ids.
