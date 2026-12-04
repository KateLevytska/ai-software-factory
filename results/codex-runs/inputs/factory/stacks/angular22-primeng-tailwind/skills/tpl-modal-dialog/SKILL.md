---
name: tpl-modal-dialog
description: Scaffolds a presentational dialog wrapping PrimeNG p-dialog over the page with two-way visibility, projected content, one confirming action, closing by ×, Escape or a click outside, and tests. Use when a task needs a confirmation or a small form in a modal.
---

# Modal dialog

Rules: FE-SPLIT-04, FE-PRIME-03, FE-TEXT-01. Factory defaults: DEF-UI-14, DEF-DS-05, DEF-UI-13.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-modal-dialog --name cancel-confirm --feature room-search --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-modal-dialog"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- `--variant feature` (default, needs `--feature`) or `shared`; `--name` without `-dialog` / `-modal`.

## Creates

```
feature/room-search/components/cancel-confirm-dialog/
  cancel-confirm-dialog.ts     CancelConfirmDialog: visible = model(false), header/confirmLabel/cancelLabel/closeLabel/destructive inputs, confirmed output
  cancel-confirm-dialog.html   p-dialog over the page (appendTo body, on-canvas), cancel and the action in the footer
  cancel-confirm-dialog.spec.ts the action emits and closes; cancel and × close without confirming
```

## Requires

nothing.

## After scaffolding

1. The page owns `open = signal(false)` and binds `[(visible)]="open"`; labels come from the page's text constants. The action's text is one word (`PRODUCT_CONFIG.ui.buttonLabelMaxWords`); what it acts on is the header's ("Скасувати бронювання?" — «Скасувати»). The second button, `cancelLabel` — «Скасувати», or «Назад» when the action itself is «Скасувати» — closes without acting, as the ×, Escape and a click outside do (DEF-UI-14).
2. A field with a calendar inside the dialog takes `[inFlow]="true"` and the full width (DEF-UI-13).
3. The page performs the action in `(confirmed)` and shows the result toast (FE-PRIME-04).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
