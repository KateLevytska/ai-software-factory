---
name: tpl-list-filter-card
description: Scaffolds the filter-list-card pattern of a feature as three presentational components with shared models, loading and empty states, and tests. Use when a task shows a searchable list of items as cards.
---

# Filter, list and card

Rules: FE-SPLIT-02, FE-ERR-02, FE-FORM-01, FE-PERF-01, FE-TW-03.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-list-filter-card --name offer --feature room-search --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-list-filter-card"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- `--name` is the item noun, without `-list` / `-card` / `-filter`; needs `--feature`.

## Creates

```
feature/room-search/
  components/offer-filter/   OfferFilter: value input, applied output (Signal Forms)
  components/offer-list/     OfferList: items, loading inputs; selected output; @for … @empty
  components/offer-card/     OfferCard: item input, selected output
  models/offer-list.model.ts OfferItem, OfferFilterValue, EMPTY_OFFER_FILTER
  models/offer-list.constants.ts OFFER_LIST_TEXT (FE-TEXT-01)
```

## Requires

The product's shared fields, `shared/ui/text-field/text-field.ts` (`tpl-shared-form-control`): every field is one of them (FE-FORM-03), so its label, placeholder and errors follow `brand.fieldLabels` (DEF-DS-04). Missing → scaffold `tpl-shared-form-control` first.

## After scaffolding

1. Replace the example fields of `OfferItem` and `OfferFilterValue`.
2. Wire it in the page: the page owns the filter signal and the resource (`tpl-feature-service`), passes `items` and `loading`, and renders the error state itself (FE-ERR-02).
3. Heavy cards or long lists: see `fe-performance` (`@defer`, `track`).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
