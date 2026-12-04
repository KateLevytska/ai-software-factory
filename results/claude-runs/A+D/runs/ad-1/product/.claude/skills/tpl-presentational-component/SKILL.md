---
name: tpl-presentational-component
description: Scaffolds a presentational component with a signal input, content projection and a DOM test, either inside a feature or in shared/ui. Use when a task needs a new child component that only takes inputs and emits outputs.
---

# Presentational component

Rules: FE-SPLIT-02, FE-COMP-03, FE-NAME-02, FE-NAME-03, FE-STRUCT-02.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-presentational-component --name room-summary --feature room-search --prefix acme
$SCAFFOLD tpl-presentational-component --name empty-state --variant shared --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-presentational-component"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- `--variant feature` (default, needs `--feature`) or `shared` (for components used by 2+ features).
- `--name` without `-component` / `-page`; names such as `input`, `select`, `form` are rejected (FE-NAME-08).

## Creates

```
feature/room-search/components/room-summary/   (or shared/ui/empty-state/)
  room-summary.ts        RoomSummary, heading = input.required<string>()
  room-summary.html      heading + <ng-content />
  room-summary.spec.ts
```

## Requires

nothing.

## After scaffolding

1. Replace the example `heading` input with the inputs the task needs; add `output<T>()` for every user intent.
2. Never inject data services, `Router` or `ActivatedRoute` here (FE-SPLIT-02).
3. Extend the spec with AC tests that set inputs via `setInput` and assert DOM and outputs.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
