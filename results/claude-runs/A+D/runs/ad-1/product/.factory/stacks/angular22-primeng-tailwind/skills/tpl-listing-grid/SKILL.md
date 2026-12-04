---
name: tpl-listing-grid
description: Scaffolds the results of a catalog search on a photo page on the angular22-primeng-tailwind stack (pattern resource-catalog, reference-frontend tables-list and dishes-list) - a toolbar with the count, the filters and the sort, listing cards linking to each item's page with the search kept, and a numbered pager. Use for the hotels list and similar catalogs.
---

# Listing grid

Rules: FE-UI-01, FE-UI-02, FE-UI-03, FE-TEXT-01, FE-PERF-05. Factory default: DEF-UI-07 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-listing-grid --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-listing-grid"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/results-toolbar/   ResultsToolbar: h2 count (aria-live), toolbarSort beside it and toolbarFilters below from lg
  ui/listing-card/      ListingCard: photo, the heading as the card's one link (link + linkQuery), facts, cardFooter
  ui/page-pager/        PagePager: [(page)] 0-based, pageCount, previous, a window of numbers, next
  ui/cover-photo/       CoverPhoto (shared: written once, kept)
  models/               PagerTexts, PagerPage
  utils/                listPageNumbers
```

## Requires

The colour tokens `canvas`, `scrim` with its generated `on-scrim` (the toolbar on the photo), `primary`, `text-inverse` (the current page's label on `primary`); the icons `chevron-left`, `chevron-right`.

## The hotels (domain booking, skill `booking-resource-catalog`)

```html
<acme-results-toolbar [heading]="foundText()">
  <div toolbarFilters>
    <button pButton type="button" [outlined]="true" class="w-full lg:hidden" (click)="filtersOpen.set(true)">{{ text.filters }}</button>
    <div class="hidden flex-wrap gap-3 lg:flex">…price, amenities (p-popover each), "Reset" while a filter is chosen</div>
  </div>
  <p-select toolbarSort [formField]="searchForm.sort" [options]="sortOptions" [attr.aria-label]="text.sort" />
</acme-results-toolbar>
<div class="grid gap-4 lg:grid-cols-2">
  @for (hotel of hotels(); track hotel.id) {
    <acme-listing-card [heading]="hotel.name" [photo]="hotel.photoUrl" [link]="hotel.link" [linkQuery]="stayQuery()">
      …stars (icons, the number in words for screen readers), ⌖ city, the score when there is one, two amenities (icon + word)
      <p cardFooter><span class="font-heading text-subtitle font-semibold">{{ hotel.priceFrom }}</span> {{ text.perNight }}</p>
      <a cardFooter pButton [routerLink]="hotel.link" [queryParams]="stayQuery()">{{ text.view }}</a>
    </acme-listing-card>
  }
</div>
<acme-page-pager [(page)]="page" [pageCount]="pageCount()" [texts]="text.pager" />
```

- Filters as in the reference's dish types: amenities are toggle chips (`p-selectbutton [multiple]="true"`), each with its icon; stars are not a filter (shown on the cards only); the price per night a range (`p-slider [range]="true"`); from lg each sits in a `p-popover` behind its chip, on phones all of them in a bottom `p-drawer` with Apply and Reset. A popover whose range is wrong stays open: `[dismissable]="!priceInvalid()"` (a click outside does not close it) and its chip's toggle is ignored while the error shows, so the error is seen where it is fixed (DEF-DS-05). Reset is shown only while a filter is chosen (`activeCount() > 0`, in the toolbar, the drawer and the empty state alike).
- Sort as in the reference: popularity first, popularity ascending, price ascending, price descending — values `popularity,desc` …, the API's format.
- Every search, filter, sort and page lives in the URL query; a change of the search or a filter goes back to page 0.
- Search is busy until the answer (`p-button [loading]`, disabled), the grid shows skeleton cards meanwhile (DEF-UI-12).
- Empty state as in the reference: an illustration and what to change (dates, guests, filters), whenever the answer has no items, and "Reset", which clears every condition of the search — place, dates, guests, price, amenities — so hotels show again (DEF-UI-07); a failed load offers to retry.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
