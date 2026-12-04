---
name: tpl-model-enum
description: Scaffolds one model interface, enum or UI-text constants file with the correct file name, location and naming. Use when a task needs a new view model, a set of enum values from the API, or text constants.
---

# Model, enum or text constants

Rules: FE-NAME-05, FE-NAME-06, FE-NAME-07, FE-TEXT-01.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-model-enum --name room --feature room-search --variant model --prefix acme
$SCAFFOLD tpl-model-enum --name room-type --feature room-search --variant enum --values SINGLE,DOUBLE,SUITE --prefix acme
$SCAFFOLD tpl-model-enum --name common --variant shared-text --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-model-enum"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- `--variant`: `model` (default), `enum`, `text`, or `shared-model`, `shared-enum`, `shared-text`.
- `--values` (enum only): the API's values in SCREAMING_CASE; members become PascalCase (`DOUBLE` → `Double = 'DOUBLE'`).

## Creates

```
feature/room-search/models/room.model.ts          interface Room
feature/room-search/models/room-type.enum.ts      enum RoomType { Single = 'SINGLE', … }
shared/models/common.constants.ts                 COMMON_TEXT
```

## Requires

nothing.

## After scaffolding

1. Fill in fields (`readonly`, suffix by role: `*ViewModel`, `*Request`, …) or texts.
2. Enum values must equal the backend values; never compare them as string literals elsewhere.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
