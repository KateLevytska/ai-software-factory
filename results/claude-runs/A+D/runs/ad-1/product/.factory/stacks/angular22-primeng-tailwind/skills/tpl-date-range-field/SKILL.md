---
name: tpl-date-range-field
description: Scaffolds a stay's dates as one Signal Forms field on the angular22-primeng-tailwind stack (patterns resource-catalog, resource-details, staff-desk and report-builder) - check-in and check-out triggers opening one PrimeNG range calendar with the stay's summary, Clear and Apply, a panel from lg and inline on phones, value { checkIn, checkOut } as YYYY-MM-DD. Use when a search or a booking form chooses a stay's dates.
---

# Date range field

Rules: FE-FORM-01, FE-FORM-03, FE-UI-01, FE-TEXT-01, FE-TW-09, FE-TW-10. Domain: BKG-INV-003, BKG-INV-004 (the stay's rules are the form's validators). Factory defaults: DEF-UI-13, DEF-DS-01, DEF-DS-04, DEF-DS-05.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-date-range-field --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-date-range-field"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/date-range-field/   DateRangeField: FormValueControl<StayRange | null>; triggers, the calendar panel,
                         a draft until Apply, Clear, Esc and a click outside close it
  models/                StayRange, DateRangeTexts, DateTriggerLook and DatePanelLook (each state's whole look)
  utils/                 toIsoDate, fromIsoDate, formatShownDate, countStayNights (one function per file)
  config/                CALENDAR_CONFIG (Monday first, the day's milliseconds)
```

## Requires

The colour tokens `canvas`, `border`, `primary`, `text-secondary`, `danger`; the theme's `h-control`, `rounded-control`, `on-canvas` and `panel-host` (skeleton `styles.css`); `@core/theme/read-field-labels.util`; the icons `calendar`, `chevron-down`.

## Use

```html
<acme-date-range-field [formField]="searchForm.stay" [texts]="text.stay" [minDate]="today" [maxDate]="lastDay" />
<!-- in a dialog: the calendar stays in the flow, the field and the calendar the dialog's full width -->
<acme-date-range-field [formField]="changeForm.stay" [texts]="text.stay" [inFlow]="true" />
```

The card or row that holds the field has `panel-host`, so the open calendar lies over the sections after it (a state card, glass) and stays clickable.

```ts
stay: {
  checkIn: 'Заїзд',
  checkOut: 'Виїзд',
  empty: 'Оберіть дату',
  summary: (stay: StayRange, nights: number) => `${formatDays(stay)} · ${nights} ${pluralNights(nights)}`,
  pickBoth: 'Оберіть заїзд і виїзд',
  calendarLabel: 'Дати перебування',
  clear: 'Очистити',
  apply: 'Застосувати',
},
```

- The value is the API's stay: `checkIn` and the exclusive `checkOut`, calendar days as `YYYY-MM-DD`, never a `Date` with a time zone.
- `minDate` is today and `maxDate` the last day of the booking window (`PRODUCT_CONFIG.domain.stay.windowDays`); the length of the stay (at most `PRODUCT_CONFIG.domain.stay.maxNights` nights) is a validator of the form's schema, shown under the field once it is touched.
- One calendar of `PRODUCT_CONFIG.ui.calendarMonths` month(s), as wide as the field; the summary has its own line and Clear and Apply the line under it, so the panel never changes its width (DEF-UI-13).
- Only the days the rules refuse are closed: before `minDate`, past `maxDate`, and — once only the check-in is chosen — past the check-in plus `PRODUCT_CONFIG.domain.stay.maxNights`. An earlier free day is never closed: picking it makes it the new check-in; picking the chosen check-in again clears the choice. The limits are the ones the validator uses.
- The triggers are fields of the row: `h-control`, `rounded-control`, one border that changes colour, never width; the label over each is visible or for screen readers only by `PRODUCT_CONFIG.brand.fieldLabels` (DEF-DS-04), and with the labels hidden an empty trigger shows its own name («Заїзд», «Виїзд») instead of `empty`, so the two never read the same; the line under the field is kept for its error, so an error never moves the row (DEF-DS-01).
- A day chosen in the calendar shows in its field at once; clicking a day never closes the panel (PrimeNG re-renders the cells, so an outside-click handler must test the event's path, not `contains(target)`).
- The nights are calendar days between the dates (`countStayNights`), never hours.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
