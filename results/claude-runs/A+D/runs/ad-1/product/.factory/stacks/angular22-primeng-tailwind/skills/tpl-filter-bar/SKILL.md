---
name: tpl-filter-bar
description: Scaffolds a search on a photo page on the angular22-primeng-tailwind stack (pattern resource-details) - a filter bar card with its fields in one row and the search button at its end from lg, one column on phones, and the media card of each result, which opens the result's details. Use for a hotel's room search and similar searches of one item's offers.
---

# Filter bar and results

Rules: FE-UI-01, FE-UI-02, FE-FORM-01, FE-TW-07, FE-PERF-05.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-filter-bar --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-filter-bar"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/filter-bar/        FilterBar: the layout of a search form's fields and its filterAction button, 70 % opaque
  ui/media-card/        MediaCard (shared with tpl-tabbed-media-list: written once, kept); openable + opened
  ui/cover-photo/       CoverPhoto (shared: written once, kept)
```

## Requires

The colour tokens `canvas`, `border`, `scrim`, `primary`.

## The rooms of a hotel (domain booking, skill `booking-resource-page`)

```html
<h2 class="font-heading text-subtitle font-semibold">{{ text.availableRooms }}</h2>
<form (submit)="search($event)">
  <acme-filter-bar>
    …the stay's acme-date-range-field, guests, rooms and category each in an acme-search-field (tpl-search-panel)
    <button pButton filterAction type="submit">{{ text.findRooms }}</button>
  </acme-filter-bar>
</form>
<p class="font-medium">{{ foundText() }}</p>
@for (room of rooms(); track room.roomId) {
  <acme-media-card [heading]="room.name" [photo]="room.cover" [openable]="true" (opened)="openRoom(room)">
    <span class="w-fit rounded-badge bg-primary/15 px-2 py-0.5 text-body-sm">{{ room.category }}</span>
    <p>{{ room.facts }}</p>
    <ul class="flex flex-wrap gap-3 text-body-sm">…the features, an icon and words each</ul>
    <div cardAside class="flex flex-col gap-2 md:items-center">
      <p><span class="font-heading text-subtitle font-semibold">{{ room.pricePerNight }}</span> {{ text.perNight }}</p>
      <p class="text-body-sm text-text-secondary">{{ room.stayPrice }}</p>
      <button pButton type="button" class="w-full" (click)="openRoom(room)">{{ text.book }}</button>
    </div>
  </acme-media-card>
}
```

- The search's values live in the URL query (check-in, check-out, guests, rooms, category) so a visitor who signs in to book returns to the same search.
- The whole card opens the room's details dialog (`p-dialog`, `[modal]="true"`): the room's photos (`tpl-photo-gallery`), its facts and features, the prices, and the real Book. Its own Book button opens the same dialog.
- Prices come from the API, formatted with the offer's currency; the client never recomputes the stay's total.

## After scaffolding

1. The fields as on the hotels list (`tpl-date-range-field`, `tpl-search-panel` → SearchField) with Signal Forms (`fe-forms-signal`); an invalid stay is explained at the field and never searched.
2. Loading, empty and failed states of the results as for any list (`fe-ui-patterns`).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
