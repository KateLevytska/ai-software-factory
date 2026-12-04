---
name: tpl-signal-form
description: Scaffolds a presentational Signal Forms form with a typed model, schema validators, error messages, submit output, text constants and tests. Use when a task adds a form that collects and validates user input.
---

# Signal Forms form

Rules: FE-FORM-01 … FE-FORM-05, FE-SPLIT-02, FE-TEXT-01.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-signal-form --name guest-details --feature room-search --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-signal-form"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- `--name` without `-form`; needs `--feature`.

## Creates

```
feature/room-search/
  components/guest-details-form/guest-details-form.ts     GuestDetailsForm: initialValue input, submitted output
  components/guest-details-form/guest-details-form.html   [formField] bindings, touched-only errors
  components/guest-details-form/guest-details-form.spec.ts empty → no emit + message; valid → emit
  models/guest-details-form.model.ts   GuestDetailsFormModel, EMPTY_GUEST_DETAILS_FORM
  models/guest-details-form.constants.ts   GUEST_DETAILS_FORM_TEXT (FE-NAME-05: texts live in *.constants.ts)
```

## Requires

The product's shared fields, `shared/ui/text-field/text-field.ts` (`tpl-shared-form-control`): every field is one of them (FE-FORM-03), so its label, placeholder and errors follow `brand.fieldLabels` (DEF-DS-04). Missing → scaffold `tpl-shared-form-control` first.

## After scaffolding

1. Replace the example `title` field with the task's fields; add validators to the schema (`required`, `email`, `minLength`, `minDate`, `validate`, `debounce`).
2. Cross-field rules go to `validators/` as exported functions with their own spec (FE-FORM-02).
3. The page handles `(submitted)` and shows server `fieldErrors` (FE-ERR-03).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
