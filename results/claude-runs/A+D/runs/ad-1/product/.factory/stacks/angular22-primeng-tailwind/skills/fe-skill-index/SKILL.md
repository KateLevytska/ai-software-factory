---
name: fe-skill-index
description: Maps each kind of frontend work on the angular22-primeng-tailwind stack to the skills that must be in context. Used by the Context Builder to preload skills and by the Frontend Agent to confirm nothing is missing. Use at the start of every frontend task.
---

# Frontend skill index — `angular22-primeng-tailwind`

Rules live in `conventions/` of this stack (ids like `FE-SPLIT-02`). Skills explain how to apply them; when a skill and a rule disagree, the rule wins and the skill is a defect to report.

Examples in all skills use the placeholder selector prefix `acme`. Use the `frontend.prefix` from `project.yaml`.

## Always in context

`fe-project-structure`, `fe-naming`, `fe-code-quality` — plus the core skills `result-format` and `ac-traceability`.

## By kind of work

| Kind of work (from the task)            | Add these skills                                                                                                                                                                                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New routed screen                       | `fe-component-signals`, `tpl-feature-page`, `tpl-page-preloader`, `fe-smart-presentational`, `fe-routing`, `fe-error-handling`, `fe-tailwind-usage`, `fe-ui-text-a11y`, `fe-testing-components`, `fe-data-access`, `tpl-model-enum`, `fe-ui-patterns` |
| Design system build                     | `fe-design-system`, `fe-component-signals`, `tpl-presentational-component`, `tpl-shared-form-control`, `fe-smart-presentational`, `fe-tailwind-usage`, `fe-primeng`, `fe-ui-text-a11y`, `fe-testing-components`                                       |
| New presentational component            | `fe-component-signals`, `tpl-presentational-component`, `fe-smart-presentational`, `fe-tailwind-usage`, `fe-ui-text-a11y`, `fe-testing-components`                                                                                                    |
| List with filters and cards             | `fe-component-signals`, `tpl-list-filter-card`, `fe-smart-presentational`, `fe-data-access`, `fe-forms-signal`, `fe-performance`                                                                                                                      |
| Reading data from the API               | `tpl-feature-service`, `fe-api-models`, `fe-data-access`, `fe-state-signals`, `fe-error-handling`, `fe-testing-services`, `tpl-model-enum`                                                                                                            |
| Writing data (create / update / delete) | `tpl-feature-service`, `fe-data-access`, `fe-error-handling`, `fe-testing-services`, `tpl-model-enum`                                                                                                                                                 |
| Form                                    | `fe-component-signals`, `tpl-signal-form`, `fe-forms-signal`, `fe-error-handling`, `fe-ui-text-a11y`, `fe-testing-components`, `fe-data-access`, `tpl-model-enum`, `tpl-shared-form-control`                                                          |
| Reusable form control                   | `fe-component-signals`, `tpl-shared-form-control`, `fe-forms-signal`, `fe-ui-text-a11y`, `fe-testing-components`                                                                                                                                      |
| Dialog                                  | `fe-component-signals`, `tpl-modal-dialog`, `fe-smart-presentational`, `fe-primeng`                                                                                                                                                                   |
| Shared client state                     | `fe-state-signals`, `fe-testing-services`                                                                                                                                                                                                             |
| Route, guard or role-based UI           | `tpl-role-guard`, `fe-routing`, `fe-guards-roles`                                                                                                                                                                                                     |
| HTTP plumbing (auth, refresh, errors)   | `tpl-interceptor`, `fe-http-interceptors`, `fe-error-handling`, `fe-testing-services`                                                                                                                                                                 |
| Theme, tokens, layout shell             | `fe-component-signals`, `fe-tailwind-theme`, `fe-tailwind-usage`, `fe-primeng`, `fe-ui-patterns`, `tpl-app-shell`, `tpl-page-preloader`                                                                                                               |
| PrimeNG component usage                 | `fe-component-signals`, `fe-primeng`, `fe-tailwind-usage`                                                                                                                                                                                             |
| Performance issue                       | `fe-performance`, `fe-component-signals`                                                                                                                                                                                                              |
| Contract mocks (test mode)              | `fe-contract-mocks`, `fe-data-access`, `fe-http-interceptors`, `fe-api-models`, `fe-testing-services`                                                                                                                                                 |
| Page pattern auth-split                 | `fe-ui-patterns`, `tpl-auth-layout`, `fe-routing`, `fe-ui-text-a11y`                                                                                                                                                                                  |
| Page pattern home-showcase              | `fe-ui-patterns`, `tpl-hero-banner`, `tpl-showcase-grid`, `fe-routing`, `fe-ui-text-a11y`, `fe-performance`                                                                                                                                           |
| Page pattern account-profile            | `fe-ui-patterns`, `tpl-account-profile`, `tpl-tabbed-media-list`, `tpl-cascade-form`, `tpl-review-dialog`, `tpl-shared-form-control`, `fe-forms-signal`, `fe-routing`, `fe-ui-text-a11y`                                                              |
| Page pattern resource-details           | `fe-ui-patterns`, `tpl-detail-overview`, `tpl-photo-gallery`, `tpl-filter-bar`, `tpl-date-range-field`, `tpl-search-panel`, `tpl-modal-dialog`, `fe-forms-signal`, `fe-data-access`, `fe-routing`, `fe-ui-text-a11y`                                  |
| Page pattern resource-catalog           | `fe-ui-patterns`, `tpl-search-panel`, `tpl-date-range-field`, `tpl-listing-grid`, `tpl-detail-overview`, `fe-forms-signal`, `fe-data-access`, `fe-routing`, `fe-ui-text-a11y`                                                                         |
| Page pattern staff-desk                 | `fe-ui-patterns`, `tpl-record-grid`, `tpl-search-panel`, `tpl-date-range-field`, `tpl-cascade-form`, `tpl-modal-dialog`, `tpl-role-guard`, `fe-forms-signal`, `fe-data-access`                                                                        |
| Page pattern staff-admin                | `fe-ui-patterns`, `tpl-data-table`, `tpl-tabbed-media-list`, `tpl-modal-dialog`, `tpl-role-guard`, `fe-forms-signal`, `fe-data-access`                                                                                                                |
| Page pattern report-builder             | `fe-ui-patterns`, `tpl-data-table`, `tpl-filter-bar`, `tpl-date-range-field`, `tpl-role-guard`, `fe-forms-signal`, `fe-data-access`                                                                                                                   |
| Cascading form                          | `fe-component-signals`, `tpl-cascade-form`, `fe-forms-signal`, `fe-data-access`, `fe-api-models`, `tpl-shared-form-control`                                                                                                                           |
| Notifications                           | `fe-component-signals`, `tpl-notification-bell`, `tpl-feature-service`, `fe-data-access`, `fe-api-models`, `fe-primeng`, `fe-ui-text-a11y`                                                                                                            |
| Bug fix                                 | `fe-component-signals`, `fe-testing-components`, `fe-testing-services` for the regression test; name the code in the kind — `Bug fix (Form)` — and that row's skills come too                                                                         |

A task usually spans several rows; take the union. A `Page pattern …` row is not a kind of work: the Context Builder adds it when the task's UI brief names that pattern (`ui.pattern`). When the task builds on an approved design (its mockup and the design system), the row's `tpl-*` skills are left out: the screen takes those components from `shared/ui` as its mockup names them (`fe-design-system`), it does not scaffold them again. Domain UI skills (`booking-*` and others) come from the active domain package, not from this index.

## Status of this index

Template skills (`tpl-*`) create files through one CLI (`stack.yaml → commands.scaffold`); never hand-create a file a template covers.

Code examples and templates are compiled, linted and tested against Angular 22.2 in the stack's sandbox (`scaffold/verify-sandbox.mjs`). A mismatch found there is fixed in the skill, not worked around in product code.
