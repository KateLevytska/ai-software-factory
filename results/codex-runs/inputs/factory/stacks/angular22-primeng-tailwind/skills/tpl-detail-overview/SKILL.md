---
name: tpl-detail-overview
description: Scaffolds the overview of an item's page on a brand photo on the angular22-primeng-tailwind stack (pattern resource-details) - the photo backdrop, a header with breadcrumbs, the name with stars, the place and an action slot, feature tiles (icon and words) and a score card shown only when there is a score. Use for a hotel's page and similar pages of one item.
---

# Detail overview

Rules: FE-UI-01, FE-UI-02, FE-UI-03, FE-TEXT-01, FE-TW-07. Factory default: DEF-UI-06 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-detail-overview --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-detail-overview"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/detail-header/     DetailHeader: breadcrumbs, h1 with stars (words for screen readers), place, headerAction slot
  ui/feature-tile/      FeatureTile: a listitem with the icon (content) and the words
  ui/score-card/        ScoreCard: the reviews' mean (`fields.ratingMax` scale), one decimal, a star, its words; cardFooter slot; 70 % opaque
  ui/photo-backdrop/    PhotoBackdrop (shared with tpl-account-profile: written once, kept)
  ui/cover-photo/       CoverPhoto (shared: written once, kept)
  models/               Crumb, DetailHeaderTexts, ScoreCardTexts
```

## Requires

The colour tokens `primary`, `canvas`, `background`, `scrim` with its generated `on-scrim`, `text-inverse` (the score's label on `primary`), `text-secondary`; the icons `map-marker`, `star-fill`; the brand config's photo of the page (`BRAND_CONFIG.resourcePhotoSrc`, brand.photos → resource-background).

## A hotel (domain booking, skill `booking-resource-page`)

```html
<acme-photo-backdrop [photo]="brand.resourcePhotoSrc">
  <acme-detail-header [crumbs]="crumbs()" [heading]="hotel.name" [stars]="hotel.stars" [starsLabel]="hotel.starsLabel" [place]="hotel.place" [texts]="text.header" />
  <acme-photo-gallery [photos]="hotel.photos" [texts]="text.gallery" />
  <div class="grid gap-4 lg:grid-cols-3">
    <section class="glass-card on-glass flex flex-col gap-4 p-5 lg:col-span-2" aria-labelledby="about">
      <h2 id="about" class="font-heading text-subtitle font-semibold">{{ text.about }}</h2>
      <p>{{ hotel.description }}</p>
      <div role="list" class="grid grid-cols-2 gap-3 md:grid-cols-4">
        @for (amenity of hotel.amenities; track amenity.key) {
          <acme-feature-tile [label]="amenity.label">
            <acme-icon [name]="amenity.icon" />
          </acme-feature-tile>
        }
      </div>
    </section>
    <acme-score-card [score]="hotel.score" [texts]="text.score" [place]="hotel.place">
      <a cardFooter [href]="hotel.mapLink" target="_blank" rel="noopener" class="flex items-center gap-2 text-link underline hover:no-underline">
        <acme-icon name="map-marker" />{{ text.viewOnMap }}
      </a>
    </acme-score-card>
  </div>
  …the search and the rooms (tpl-filter-bar)
</acme-photo-backdrop>
```

- Crumbs: Hotels (the list, with the same stay in its query), then the hotel (the current page, no link).
- An amenity is a key of the API's enum mapped once to its words and icon (`fe-api-models`); an amenity PrimeIcons has no icon for (breakfast, restaurant) uses the brand's own icon from `brand.icons` (`frontend/public/brand/icons/`).
- The score card shows the score — the mean of the reviews' stars, `fields.ratingMin`–`fields.ratingMax` (BKG-REV-001) — only when the API has one, and under it the hotel's map, embedded from its coordinates (`place`: latitude and longitude, read by the server from the admin's Google Maps link, DEF-FORM-02); "View on map" opens that link. The card fills its cell, so it is as tall as "About" (DEF-DS-05). The number of reviews is not shown.
- Every icon is `Icon` (`<__prefix__-icon name>`: `<use href="/brand/icons/<name>.svg#icon">` in `currentColor`), never an `<img>` and never a PrimeIcons import: it takes the colour of the text beside it on any surface.

## After scaffolding

1. Texts of the header, the score and the page in the page's constants (FE-TEXT-01). The page's photo is `BRAND_CONFIG.resourcePhotoSrc`, read from `PRODUCT_CONFIG.brand.photos` → `resource-background`: never typed.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
