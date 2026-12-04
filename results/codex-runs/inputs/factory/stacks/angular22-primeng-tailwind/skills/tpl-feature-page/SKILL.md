---
name: tpl-feature-page
description: Scaffolds a new feature folder with its routed smart page, page spec and text constants on the angular22-primeng-tailwind stack. Use when a task adds a new screen reachable by URL.
---

# Feature page

Rules: FE-STRUCT-01, FE-NAME-01, FE-NAME-02, FE-SPLIT-01, FE-TEXT-01, FE-ROUTE-01.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-feature-page --name room-search --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-feature-page"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- `--name`: kebab-case feature name **without** `-page` (the template adds it).

## Creates

```
feature/room-search/
  room-search-page.ts       RoomSearchPage, selector acme-room-search-page
  room-search-page.html
  room-search-page.spec.ts  renders the title from the text constants
  models/room-search.constants.ts   ROOM_SEARCH_TEXT
```

## Requires

`core/routing/app-route.enum.ts` (the app shell).

## After scaffolding

1. Add the path to `AppRoute` and register the lazy `loadComponent` route (printed in `next`) — see `fe-routing`.
2. Replace the placeholder title; add the page's data loading with services (`tpl-feature-service`) and children (`tpl-presentational-component`, `tpl-list-filter-card`).
3. Add AC tests to the page spec (`fe-testing-components`).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
