---
name: tpl-search-panel
description: Scaffolds the top of a search page on a brand photo on the angular22-primeng-tailwind stack (patterns resource-catalog and staff-desk, reference-frontend page-header and book-table-form) - the page's lead and h1, a search panel whose fields share one row with the search button from lg and sit in a white card on phones, and the field frame with an icon and a small label. Use for the hotels list and similar search pages.
---

# Search panel

Rules: FE-UI-01, FE-UI-02, FE-UI-03, FE-FORM-01, FE-TEXT-01. Factory default: DEF-UI-07 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-search-panel --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-search-panel"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/page-intro/     PageIntro: h1 and lead (the lead above from md, below on phones), on-scrim
  ui/search-panel/   SearchPanel: a white card of fields on phones, one row with searchAction from lg
  ui/search-field/   SearchField: its label (visible or for screen readers, DEF-DS-04) over a frame of one
                     control's height — fieldIcon and the control
```

## Requires

The colour tokens `canvas`, `border`, `primary`, `text-secondary`, `scrim` with its generated `on-scrim` (the intro on the photo); the text tokens `display`, `subtitle`; the theme's `h-control`, `rounded-control`, `on-canvas`, `panel-host`; `@core/theme/read-field-labels.util`.

## The hotels' search (domain booking, skill `booking-resource-catalog`)

```html
<acme-page-intro [heading]="text.heading" [lead]="text.lead" />
<form (submit)="search($event)">
  <acme-search-panel>
    <acme-search-field [label]="text.destination" fieldId="destination">
      <acme-icon fieldIcon name="map-marker" />
      <p-select inputId="destination" [formField]="searchForm.destination" [options]="destinations()" [filter]="true"
        optionLabel="label" optionValue="value" [group]="true" [pt]="{ root: { class: 'w-full border-0 shadow-none' } }" />
    </acme-search-field>
    <acme-date-range-field [formField]="searchForm.stay" [texts]="text.stay" [minDate]="today" [maxDate]="lastDay" />
    <acme-search-field [label]="text.guests" fieldId="guests">
      <acme-icon fieldIcon name="user" />
      <p-inputnumber inputId="guests" [formField]="searchForm.guests" [showButtons]="true" buttonLayout="horizontal" [min]="guests.min" [max]="guests.max" />
    </acme-search-field>
    <button pButton searchAction type="submit" [loading]="isSearching()" [disabled]="isSearching()">
      {{ text.findHotels }}
    </button>
  </acme-search-panel>
</form>
```

- As in the reference: the destinations come from the API (cities, then hotels, grouped), the guests are a stepper from `PRODUCT_CONFIG.domain.stay.guestsMin` to `guestsMax` (`guests` in the page's config), the search button is enabled only while the form is valid (DEF-FLD-10) and is busy — a spinner, disabled — from the press until the answer (`isSearching()` from the list's resource, DEF-UI-12), so a second press sends nothing.
- The search lives in the URL query; the page reads it on load, so a shared link and the way back show the same results.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
