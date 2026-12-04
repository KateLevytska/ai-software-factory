---
name: tpl-auth-layout
description: Scaffolds the shared full-screen layout of the sign-in and registration pages (pattern auth-split) - logo, eyebrow and heading, a two-layer overlay on the brand photo and a column for the page's form - on the angular22-primeng-tailwind stack. Use when a task builds the first page of the auth-split pattern.
---

# Auth layout

Rules: FE-UI-01, FE-UI-03, FE-UI-04, FE-SPLIT-02, FE-TW-03.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-auth-layout --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-auth-layout"`; `next` lists the follow-up edits. It never overwrites a file: when `shared/ui/auth-layout/` exists, use it instead of scaffolding again.

## Options

None: one layout per product.

## Creates

```
shared/ui/auth-layout/
  auth-layout.ts          AuthLayout, inputs eyebrow and heading; projects the page's form
  auth-layout.html        photo, overlay (dim + gradient), logo, eyebrow, h1, column
  auth-layout.spec.ts
shared/ui/cover-photo/    CoverPhoto, PhotoFocus, toPhotoFocus: the photo and its fallback (kept when another template wrote it)
core/config/brand.config.ts   BRAND_CONFIG: productName, logo and the photos, read from PRODUCT_CONFIG —
                              written when missing, kept when another template (tpl-app-shell) wrote it
```

## Requires

`core/routing/app-route.enum.ts` and `core/layout/brand-logo` (the app shell: its logo, whose alt is the product's name, names the link home) and the colour token `scrim` and its generated `on-scrim` (the scrim's colours for what lies on a photo) in `styles.css` (FE-TW-03).

## After scaffolding

1. Leave `core/config/brand.config.ts` as it is: `productName` reads `PRODUCT_CONFIG.identity.name`, `logoSrc` and `logoSize` `PRODUCT_CONFIG.brand.logo` and `logoSize` (the size the Factory read from the approved file), `authPhotoSrc` and `authPhotoFocus` `PRODUCT_CONFIG.brand.photos` → `auth-background`. A name, a path, a size or a focus is never typed: the brand the owner approves reaches the page without a code change.
2. Match the overlay to the photo's `contentSide`: `left` keeps `bg-linear-to-r`; `right` takes `bg-linear-to-l` and moves the column right with `md:ml-auto`. The logo is the shell's `BrandLogo`: one copy, its `alt` the product's name.
3. Wrap the sign-in and the registration page in it; their eyebrow and heading come from their text constants (FE-TEXT-01), the logo's name from `BRAND_CONFIG`.
4. Register those pages as routes outside the shell layout (FE-UI-04, skill `fe-ui-patterns`).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
