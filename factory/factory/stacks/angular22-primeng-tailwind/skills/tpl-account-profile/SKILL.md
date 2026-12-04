---
name: tpl-account-profile
description: Scaffolds the profile page's parts on the angular22-primeng-tailwind stack (pattern account-profile) - a page on the brand photo under the overlay and the profile card with the photo or initials and its "Change", the name with the role, the e-mail and whether it is confirmed, and a slot for the personal-data form. Use when a task builds the profile page.
---

# Account profile

Rules: FE-UI-01, FE-UI-03, FE-TEXT-01, FE-PERF-05. Factory defaults: DEF-ACC-09, DEF-ACC-11, DEF-ACC-12, DEF-UI-05 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-account-profile --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-account-profile"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/photo-backdrop/            PhotoBackdrop: the page on a brand photo (input photo), overlay of the
                                sign-in pages, `on-scrim`; the page's content projected
                                (shared with tpl-detail-overview: written once, kept)
  ui/profile-card/              ProfileCard: photo (or initials) and its "Change" (the formats and size of PRODUCT_CONFIG.photos checked
                                before sending, photoChosen), "First Last (Role)", e-mail and its badge,
                                the projected form; 70 % opaque, photo and fields opaque
  ui/cover-photo/               CoverPhoto: a decorative photo filling its parent, gone when it fails
                                (shared with tpl-tabbed-media-list: written once, kept)
  models/                       PhotoProblem, ProfileCardTexts
  utils/                        build-initials, check-profile-photo
  config/profile-photo.config.ts   types, accept, maxBytes, shown size
core/config/brand.config.ts     profilePhotoSrc from PRODUCT_CONFIG.brand.photos (written when missing, kept otherwise)
```

## Requires

The colour tokens `scrim` with its generated `on-scrim`, `text-inverse` (the initials on the filled `primary`), `success-soft`, `warning-soft`; the icon `check`; the shared form fields (`tpl-shared-form-control`).

## The page

```html
<acme-photo-backdrop [photo]="brand.profilePhotoSrc">
  <div class="flex flex-col gap-2">
    <h1 class="font-heading text-title md:text-display">{{ text.title }}</h1>
    <p class="text-lead">{{ text.lead }}</p>
  </div>
  <acme-profile-card [firstName]="…" [lastName]="…" [roleLabel]="…" [email]="…" [emailConfirmed]="…"
                     [photo]="…" [texts]="text.card" (photoChosen)="uploadPhoto($event)">
    <acme-profile-form … />
  </acme-profile-card>
  @if (isCustomer()) { <!-- My bookings (tpl-tabbed-media-list) --> }
</acme-photo-backdrop>
```

## Scenarios (DEF-ACC-09, DEF-ACC-11, DEF-ACC-12)

| Scenario             | The page                                                                                                                                                    | The API                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Change photo         | an allowed file is sent at once; the new photo replaces the old in the card and the header                                                                  | the photo operation of the contract; 422 field `photo`                       |
| Refused photo        | the card says why, nothing is sent                                                                                                                          | —                                                                            |
| Change name or phone | "Save" enabled only while every field is valid (DEF-FLD-10); after success the card's heading and the header's menu show the new name                       | the own-profile update; 422 under the field it names                         |
| Change e-mail        | a changed e-mail asks for the code sent to the new address (DEF-ACC-07) in a dialog; until it is confirmed the old e-mail stays and the badge says it waits | request the change (409 taken), confirm with the code (422 wrong or expired) |
| Change password      | "Change" in the password row opens a dialog: current, new (requirements, strength), confirmation (DEF-ACC-05)                                               | 422 on a wrong current password                                              |

## After scaffolding

1. Texts of the card from the page's constants (FE-TEXT-01); the role's words from one map of the roles.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
