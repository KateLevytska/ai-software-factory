---
name: fe-code-quality
description: Shows how a frontend task on the angular22-primeng-tailwind stack reuses what main already has instead of writing it again, where code that two features share belongs, and the self-review the frontend reviewer repeats point by point. Use in every frontend task, before writing a component, service or helper and again before finishing.
---

# Frontend code quality

Rules: FE-CQ-05 … FE-CQ-07, FE-CQ-14, FE-CQ-16, FE-CQ-17, FE-STRUCT-02, FE-DATA-05, FE-ERR-03, FE-PRIME-04, FE-PRIME-05.

## Before you write a component, service or helper

Main already holds the work of earlier tasks; a second copy of it is the review finding that comes back most often.

1. Read the index of the shared code, once, at the start: from `frontend/`, `node <Factory root>/factory/stacks/angular22-primeng-tailwind/checks/run.mjs --helpers` (the script `checkConventions` runs). It lists every shared component with its tag, inputs (`*`: required), outputs and slots, and every export of `shared/` and `core/` with its parameters and what it does; `--only shared/ui` (or any part of a path) narrows it. Open a shared file only to change it or when the index does not say enough. For markup, search the classes or roles you are about to write (`grep -rln 'role="alert"' src/app`).
2. One does the job: use it. One almost does: give it an input or an option where it lives, with its spec, instead of writing a second.
3. It lives in another feature and you need it too: move it to `shared/` (a presentational component to `shared/ui`, a pure function to `shared/utils`) and use it from both features (FE-STRUCT-02).
4. The same text in two places: one constant; an enum the generated API models already have (`Role`): import that one.

## Where shared code goes

| What two features share                        | Where it goes                                                  |
| ---------------------------------------------- | -------------------------------------------------------------- |
| a block of markup (field errors, a page frame) | a presentational component in `shared/ui`                      |
| a pure calculation or formatting               | a util in `shared/utils`                                       |
| what a page does with a failed request         | a util that splits the failure, called by each page            |
| toasts and confirmations                       | the one `ToastService` / `ConfirmService` in `shared/services` |
| a user-facing text                             | the feature's text constants, or `shared/config` when shared   |

## What the checks report

`check:conventions` reports a run of 40 tokens over 4 lines (35 over 3 in a template) found twice (FE-CQ-16) and an exported name, an enum's values or a text defined twice, the generated API enums included (FE-CQ-17). Each finding names the other place. The same logic in other words is what only the reviewer sees (FE-CQ-05).

## Checklist

Before you finish, read your own diff (`git diff main -- .`) against these points; the frontend reviewer checks the same ones.

- [ ] Nothing you wrote already exists under another name, and no markup, class set or logic is written twice in your change (FE-CQ-05).
- [ ] No markup, branch or asset for a mode the product does not have (FE-CQ-06); a mapping is a table, not branches (FE-CQ-07); a base class only with an extension point (FE-CQ-14).
- [ ] Services return typed `Observable`s or resources; the page subscribes, navigates and shows toasts (FE-DATA-05).
- [ ] Field errors from the server sit on their controls; every other failure goes through the `ToastService` of `shared/services` (FE-ERR-03, FE-PRIME-04).
- [ ] Icons come from the approved brand only (FE-PRIME-05); the icons a stack template uses are the brand's too (its Requires).
- [ ] Every text the user reads is the app's own: a server's `detail` or field message is never shown, a text is chosen by `rule`, field and status (FE-TEXT-01).
- [ ] A presentational component injects no service but UI ones: time, data and the user come in as inputs (FE-SPLIT-03).
- [ ] Each control's accessible name contains its visible text, and in a list it names its item (`Змінити Forest Lodge`), so two cards never have two buttons with one name (FE-TEXT-02).
- [ ] A client check that mirrors a server rule uses the server's limits and pattern exactly (FE-FORM-05).
- [ ] What several controls share — link focus, a page title, errors on the scrim — is a theme token or `@utility`, not a class set copied into each template (FE-CQ-05, `fe-tailwind-theme`).
- [ ] A retry shows the loading state, and the error state says what failed (FE-ERR-02); a request a page starts ends with the page (FE-STATE-03).
- [ ] Each AC read from the code once more: signed out, another role, an empty list, a failed request, a double click.
- [ ] Each spec fails if its requirement breaks: it asserts what the user sees or the request sent, not that a method was called.
- [ ] `check:conventions`, `ng lint`, the build and the specs pass.
